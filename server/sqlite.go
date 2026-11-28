package main

/*
#cgo LDFLAGS: -lsqlite3
#include <sqlite3.h>
#include <stdlib.h>
static int bind_text(sqlite3_stmt *s, int i, const char *v, int n) {
	return sqlite3_bind_text(s, i, v, n, SQLITE_TRANSIENT);
}
*/
import "C"

import (
	"encoding/json"
	"errors"
	"fmt"
	"sync"
	"unsafe"
)

type database struct {
	mu sync.Mutex
	db *C.sqlite3
}

func openDB(path string) (*database, error) {
	name := C.CString(path)
	defer C.free(unsafe.Pointer(name))
	d := &database{}
	if C.sqlite3_open(name, &d.db) != C.SQLITE_OK {
		err := d.err()
		d.close()
		return nil, err
	}
	if C.sqlite3_busy_timeout(d.db, 5000) != C.SQLITE_OK {
		err := d.err()
		d.close()
		return nil, err
	}
	if err := d.script(schema); err != nil {
		d.close()
		return nil, err
	}
	return d, nil
}

func (d *database) close()     { C.sqlite3_close(d.db) }
func (d *database) err() error { return errors.New(C.GoString(C.sqlite3_errmsg(d.db))) }

func (d *database) script(sql string) error {
	query := C.CString(sql)
	defer C.free(unsafe.Pointer(query))
	if C.sqlite3_exec(d.db, query, nil, nil, nil) != C.SQLITE_OK {
		return d.err()
	}
	return nil
}

// run accepts a single statement. Queries project a JSON object in their first column.
func (d *database) run(sql string, args ...any) ([][]byte, error) {
	query := C.CString(sql)
	defer C.free(unsafe.Pointer(query))
	var stmt *C.sqlite3_stmt
	if C.sqlite3_prepare_v2(d.db, query, -1, &stmt, nil) != C.SQLITE_OK {
		return nil, d.err()
	}
	defer C.sqlite3_finalize(stmt)
	if int(C.sqlite3_bind_parameter_count(stmt)) != len(args) {
		return nil, errors.New("SQLite parameter count mismatch")
	}
	for i, arg := range args {
		var result C.int
		switch v := arg.(type) {
		case string:
			s := C.CString(v)
			result = C.bind_text(stmt, C.int(i+1), s, C.int(len(v)))
			C.free(unsafe.Pointer(s))
		case int64:
			result = C.sqlite3_bind_int64(stmt, C.int(i+1), C.sqlite3_int64(v))
		default:
			return nil, fmt.Errorf("unsupported SQLite parameter %T", v)
		}
		if result != C.SQLITE_OK {
			return nil, d.err()
		}
	}
	var rows [][]byte
	for {
		switch C.sqlite3_step(stmt) {
		case C.SQLITE_ROW:
			value := C.sqlite3_column_text(stmt, 0)
			rows = append(rows, C.GoBytes(unsafe.Pointer(value), C.sqlite3_column_bytes(stmt, 0)))
		case C.SQLITE_DONE:
			return rows, nil
		default:
			return nil, d.err()
		}
	}
}

func (d *database) exec(sql string, args ...any) error {
	_, err := d.run(sql, args...)
	return err
}

func queryRows[T any](d *database, sql string, args ...any) ([]T, error) {
	rows, err := d.run(sql, args...)
	if err != nil {
		return nil, err
	}
	values := make([]T, len(rows))
	for i, row := range rows {
		if err := json.Unmarshal(row, &values[i]); err != nil {
			return nil, err
		}
	}
	return values, nil
}

func (d *database) transaction(fn func() error) error {
	d.mu.Lock()
	defer d.mu.Unlock()
	if err := d.script("BEGIN IMMEDIATE"); err != nil {
		return err
	}
	defer d.script("ROLLBACK")
	if err := fn(); err != nil {
		return err
	}
	return d.script("COMMIT")
}

const schema = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS customers (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL,
 landmark TEXT NOT NULL, aliases TEXT NOT NULL DEFAULT '', identity TEXT UNIQUE
);
CREATE TABLE IF NOT EXISTS jobs (
 id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id),
 service TEXT NOT NULL, job_date TEXT NOT NULL, notes TEXT NOT NULL,
 total INTEGER NOT NULL CHECK(total > 0), request_id TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS items (
 id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id),
 label TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount > 0)
);
CREATE TABLE IF NOT EXISTS payments (
 id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id),
 amount INTEGER NOT NULL CHECK(amount > 0), method TEXT NOT NULL, paid_on TEXT NOT NULL,
 request_id TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS reminders (
 id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id),
 due_date TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),
 UNIQUE(job_id, due_date)
);
CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY);
CREATE INDEX IF NOT EXISTS items_job ON items(job_id);
CREATE INDEX IF NOT EXISTS payments_job ON payments(job_id);
CREATE INDEX IF NOT EXISTS reminders_job ON reminders(job_id);
CREATE VIEW IF NOT EXISTS balances AS
 SELECT j.*, COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.job_id=j.id),0) AS paid
 FROM jobs j;
`
