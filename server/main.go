package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
)

type app struct {
	db  *database
	now func() time.Time
	ai  *modelExtractor
}

type clientError string

func (e clientError) Error() string { return string(e) }
func invalid(message string) error  { return clientError(message) }

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Print(err)
	}
}

func respond(w http.ResponseWriter, value any, err error) {
	if err == nil {
		writeJSON(w, http.StatusOK, value)
		return
	}
	var input clientError
	status, message := http.StatusInternalServerError, "The request could not be completed. Try again."
	switch {
	case errors.As(err, &input):
		status, message = http.StatusBadRequest, input.Error()
	case errors.Is(err, notFound):
		status, message = http.StatusNotFound, err.Error()
	case errors.Is(err, conflict):
		status, message = http.StatusConflict, err.Error()
	default:
		log.Print(err)
	}
	writeJSON(w, status, map[string]string{"error": message})
}

func readJSON(w http.ResponseWriter, r *http.Request, data any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<10)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(data); err != nil {
		return invalid("Send a valid JSON request.")
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		return invalid("Send a single JSON object.")
	}
	return nil
}

type extractionInput struct {
	Text  string `json:"text"`
	Draft *draft `json:"draft,omitempty"`
	Local bool   `json:"local,omitempty"`
}

func (a app) extract(w http.ResponseWriter, r *http.Request) {
	var input extractionInput
	if err := readJSON(w, r, &input); err != nil {
		respond(w, nil, err)
		return
	}
	text := strings.TrimSpace(input.Text)
	if text == "" || len(text) > 5000 {
		respond(w, nil, invalid("Enter a job description of up to 5,000 bytes."))
		return
	}
	customers, err := a.db.customers()
	if err != nil {
		respond(w, nil, err)
		return
	}
	now := a.now()
	var d draft
	if input.Draft != nil {
		d = correct(*input.Draft, text, customers, now)
	} else {
		d = extract(text, customers, now)
		if a.ai != nil && !input.Local {
			d = a.ai.extract(r.Context(), text, d)
		}
	}
	respond(w, makeReview(d, customers), nil)
}

func (a app) rematch(w http.ResponseWriter, r *http.Request) {
	var d draft
	if err := readJSON(w, r, &d); err != nil {
		respond(w, nil, err)
		return
	}
	customers, err := a.db.customers()
	matches, recommended := matchesFor(d, customers)
	respond(w, review{d, matches, recommended}, err)
}

func (a app) confirm(w http.ResponseWriter, r *http.Request) {
	var input confirmInput
	if err := readJSON(w, r, &input); err != nil {
		respond(w, nil, err)
		return
	}
	record, err := a.db.confirm(input)
	respond(w, record, err)
}

func withID(fn func(http.ResponseWriter, *http.Request, int64)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
		if err != nil || id < 1 {
			respond(w, nil, notFound)
			return
		}
		fn(w, r, id)
	}
}

func (a app) handler(static http.Handler) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		respond(w, map[string]any{"status": "ok", "today": today(a.now()), "modelEnabled": a.ai != nil}, nil)
	})
	mux.HandleFunc("POST /api/extract", a.extract)
	mux.HandleFunc("POST /api/match", a.rematch)
	mux.HandleFunc("POST /api/jobs", a.confirm)
	mux.HandleFunc("GET /api/jobs", func(w http.ResponseWriter, r *http.Request) {
		jobs, err := a.db.listJobs()
		respond(w, filterJobs(jobs, r.URL.Query().Get("q")), err)
	})
	mux.HandleFunc("GET /api/jobs/{id}", withID(func(w http.ResponseWriter, r *http.Request, id int64) {
		record, err := a.db.job(id)
		respond(w, record, err)
	}))
	mux.HandleFunc("POST /api/jobs/{id}/payments", withID(func(w http.ResponseWriter, r *http.Request, id int64) {
		var input paymentInput
		if err := readJSON(w, r, &input); err != nil {
			respond(w, nil, err)
			return
		}
		record, err := a.db.recordPayment(id, input, a.now())
		respond(w, record, err)
	}))
	mux.HandleFunc("GET /api/reminders", func(w http.ResponseWriter, r *http.Request) {
		list, err := a.db.listReminders()
		respond(w, list, err)
	})
	mux.HandleFunc("POST /api/jobs/{id}/reminders", withID(func(w http.ResponseWriter, r *http.Request, id int64) {
		var body struct {
			Due string `json:"due"`
		}
		if err := readJSON(w, r, &body); err != nil {
			respond(w, nil, err)
			return
		}
		respond(w, map[string]bool{"saved": true}, a.db.setReminder(id, body.Due, a.now()))
	}))
	mux.HandleFunc("POST /api/reminders/{id}/complete", withID(func(w http.ResponseWriter, r *http.Request, id int64) {
		respond(w, map[string]bool{"saved": true}, a.db.completeReminder(id))
	}))
	mux.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		respond(w, nil, notFound)
	})
	workspace := func(w http.ResponseWriter, r *http.Request) {
		page := r.Clone(r.Context())
		page.URL.Path = "/"
		static.ServeHTTP(w, page)
	}
	mux.HandleFunc("GET /app", workspace)
	mux.HandleFunc("GET /app/{$}", workspace)
	mux.Handle("/", static)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		switch r.URL.Path {
		case "/manifest.webmanifest":
			w.Header().Set("Content-Type", "application/manifest+json")
		case "/sw.js":
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			w.Header().Set("Cache-Control", "no-cache")
		}
		w.Header().Set("Referrer-Policy", "no-referrer")
		mux.ServeHTTP(w, r)
	})
}

func env(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func serve() error {
	path := env("DB_PATH", "./data/kaamsaathi.db")
	if err := os.MkdirAll(filepath.Dir(path), 0750); err != nil {
		return err
	}
	db, err := openDB(path)
	if err != nil {
		return err
	}
	defer db.close()
	a := app{db: db, now: time.Now, ai: newModelExtractor(os.Getenv("OPENAI_API_KEY"), env("OPENAI_MODEL", "gpt-4o-mini"))}
	if env("SEED_DEMO", "true") == "true" {
		if err := db.seed(a.now()); err != nil {
			return fmt.Errorf("seed demo: %w", err)
		}
	}
	root := env("WEB_DIR", "../web/dist")
	if _, err := os.Stat(filepath.Join(root, "index.html")); err != nil {
		return fmt.Errorf("find frontend build at %s: %w", root, err)
	}
	httpServer := &http.Server{
		Addr: ":" + env("PORT", "3000"), Handler: a.handler(http.FileServer(http.Dir(root))),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 18 * time.Second,
		IdleTimeout: 60 * time.Second,
	}
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	go func() {
		<-ctx.Done()
		shutdown, stop := context.WithTimeout(context.Background(), 4*time.Second)
		defer stop()
		_ = httpServer.Shutdown(shutdown)
	}()
	log.Printf("KaamSaathi listening on %s (optional model enabled: %t)", httpServer.Addr, a.ai != nil)
	if err := httpServer.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func main() {
	if len(os.Args) == 2 && os.Args[1] == "healthcheck" {
		client := http.Client{Timeout: 2 * time.Second}
		res, err := client.Get("http://127.0.0.1:" + env("PORT", "3000") + "/api/health")
		if err != nil {
			log.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != http.StatusOK {
			log.Fatalf("healthcheck returned %s", res.Status)
		}
		return
	}
	if err := serve(); err != nil {
		log.Fatal(err)
	}
}
