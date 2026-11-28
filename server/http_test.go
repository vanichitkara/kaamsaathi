package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"
)

func call[T any](t *testing.T, h http.Handler, method, path string, body any, status int) T {
	t.Helper()
	var payload []byte
	if body != nil {
		var err error
		payload, err = json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest(method, path, bytes.NewReader(payload)))
	if w.Code != status {
		t.Fatalf("%s %s: wanted %d; got %d %s", method, path, status, w.Code, w.Body.String())
	}
	var value T
	if err := json.Unmarshal(w.Body.Bytes(), &value); err != nil {
		t.Fatal(err)
	}
	return value
}

func TestRoundTwoFlowAndRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "ledger.db")
	db, err := openDB(path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if db != nil {
			db.close()
		}
	})
	start := func() http.Handler {
		t.Helper()
		if err := db.seed(clock); err != nil {
			t.Fatal(err)
		}
		ui := http.FileServerFS(fstest.MapFS{"index.html": {Data: []byte("<title>KaamSaathi</title>")}})
		return (app{db: db, now: func() time.Time { return clock }}).handler(ui)
	}
	h := start()
	for _, route := range []string{"/", "/app", "/app/"} {
		page := httptest.NewRecorder()
		h.ServeHTTP(page, httptest.NewRequest("GET", route, nil))
		if page.Code != 200 || !strings.Contains(page.Body.String(), "KaamSaathi") {
			t.Fatalf("%s returned %d: %s", route, page.Code, page.Body)
		}
	}
	health := call[map[string]any](t, h, "GET", "/api/health", nil, 200)
	if health["modelEnabled"] != false {
		t.Fatalf("expected no model: %+v", health)
	}
	call[map[string]string](t, h, "POST", "/api/extract", extractionInput{}, 400)
	result := call[review](t, h, "POST", "/api/extract", extractionInput{Text: "Aaj Sharma ji Central Park fan repair kiya, labour 350, capacitor 180, 300 advance."}, 200)
	if result.Recommended != 2 || len(result.Matches) != 2 {
		t.Fatalf("incorrect initial match: %+v", result)
	}
	result = call[review](t, h, "POST", "/api/extract", extractionInput{Text: "Shiv Mandir wala, labour 400.", Draft: &result.Draft}, 200)
	if result.Recommended != 1 || draftTotal(result.Draft) != 58000 {
		t.Fatalf("incorrect correction: %+v", result)
	}
	if len(call[[]job](t, h, "GET", "/api/jobs", nil, 200)) != 4 {
		t.Fatal("extraction wrote jobs before confirming")
	}
	input := confirmInput{draft: result.Draft, CustomerID: result.Recommended, RequestID: "demo-test"}
	invoice := call[job](t, h, "POST", "/api/jobs", input, 200)
	retry := call[job](t, h, "POST", "/api/jobs", input, 200)
	if retry.ID != invoice.ID || invoice.Paid != 30000 || invoice.Total != 58000 || invoice.Customer.Landmark != "Shiv Mandir" ||
		len(invoice.Items) != 2 || len(invoice.Payments) != 1 {
		t.Fatalf("incorrect invoice: %+v", invoice)
	}
	invoicePath := fmt.Sprintf("/api/jobs/%d", invoice.ID)
	for range 2 {
		call[map[string]bool](t, h, "POST", invoicePath+"/reminders", map[string]string{"due": "2026-12-04"}, 200)
	}
	call[map[string]string](t, h, "POST", invoicePath+"/payments", paymentInput{29000, "UPI", "overpayment"}, 400)
	part := call[job](t, h, "POST", invoicePath+"/payments", paymentInput{10000, "Cash", "part"}, 200)
	if part.Paid != 40000 {
		t.Fatalf("unexpected partial balance: %+v", part)
	}
	settlement := paymentInput{18000, "UPI", "settlement"}
	for range 2 {
		invoice = call[job](t, h, "POST", invoicePath+"/payments", settlement, 200)
	}
	if invoice.Paid != invoice.Total || len(invoice.Payments) != 3 {
		t.Fatalf("settlement not idempotent: %+v", invoice)
	}
	count := 0
	for _, r := range call[[]reminder](t, h, "GET", "/api/reminders", nil, 200) {
		if r.JobID == invoice.ID {
			count++
			if !r.Done {
				t.Fatal("settlement should close reminder")
			}
		}
	}
	if count != 1 {
		t.Fatalf("expected one reminder, got %d", count)
	}
	db.close()
	db, err = openDB(path)
	if err != nil {
		t.Fatal(err)
	}
	h = start()
	stored := call[job](t, h, "GET", invoicePath, nil, 200)
	found := call[[]job](t, h, "GET", "/api/jobs?q=shiv+mandir", nil, 200)
	jobs := call[[]job](t, h, "GET", "/api/jobs", nil, 200)
	if stored.Paid != 58000 || len(found) != 1 || len(jobs) != 5 {
		t.Fatalf("restart or filtered ledger mismatch: %+v / %d / %d", stored, len(found), len(jobs))
	}
}

func TestConcurrentPaymentsCannotOverpay(t *testing.T) {
	db, err := openDB(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer db.close()
	j, err := db.confirm(confirmInput{
		draft:     draft{Name: "Rao ji", Address: "A-4", Service: "Fan repair", Date: today(clock), Items: []item{{"Labour", 10000}}},
		RequestID: "test-concurrent",
	})
	if err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	results := make(chan error, 2)
	for i := range 2 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			_, err := db.recordPayment(j.ID, paymentInput{6000, "UPI", fmt.Sprint(i)}, clock)
			results <- err
		}()
	}
	wg.Wait()
	close(results)
	success := 0
	for err := range results {
		if err == nil {
			success++
		}
	}
	current, err := db.job(j.ID)
	if err != nil || success != 1 || current.Paid != 6000 {
		t.Fatalf("concurrent payment results: %d, %+v, %v", success, current, err)
	}
}

func TestUnavailableModelFallsBack(t *testing.T) {
	m := &modelExtractor{key: "dummy", model: "dummy", endpoint: "https://unit.test", client: &http.Client{Transport: failedTransport{}}}
	input := "Sharma ji fan repair, labour 530."
	result := m.extract(t.Context(), input, extract(input, duplicates, clock))
	if len(result.Warnings) != 1 || draftTotal(result) != 53000 {
		t.Fatalf("model failure lost draft: %+v", result)
	}
}

type failedTransport struct{}

func (failedTransport) RoundTrip(*http.Request) (*http.Response, error) {
	return nil, fmt.Errorf("offline")
}
