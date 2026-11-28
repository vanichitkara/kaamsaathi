package main

import (
	"errors"
	"fmt"
	"strings"
	"time"
	_ "time/tzdata"
)

type customer struct {
	ID       int64  `json:"id"`
	Name     string `json:"name"`
	Address  string `json:"address"`
	Landmark string `json:"landmark"`
	Aliases  string `json:"-"`
}

type item struct {
	Label  string `json:"label"`
	Amount int64  `json:"amount"`
}

type payment struct {
	ID     int64  `json:"id"`
	Amount int64  `json:"amount"`
	Method string `json:"method"`
	Date   string `json:"date"`
}

type job struct {
	ID       int64     `json:"id"`
	Customer customer  `json:"customer"`
	Service  string    `json:"service"`
	Date     string    `json:"date"`
	Notes    string    `json:"notes"`
	Total    int64     `json:"total"`
	Paid     int64     `json:"paid"`
	Items    []item    `json:"items"`
	Payments []payment `json:"payments"`
}

type reminder struct {
	ID      int64  `json:"id"`
	JobID   int64  `json:"jobId"`
	Name    string `json:"name"`
	Service string `json:"service"`
	Due     string `json:"due"`
	Balance int64  `json:"balance"`
	Done    bool   `json:"done"`
}

type draft struct {
	Name     string   `json:"name"`
	Address  string   `json:"address"`
	Landmark string   `json:"landmark"`
	Service  string   `json:"service"`
	Date     string   `json:"date"`
	Notes    string   `json:"notes"`
	Items    []item   `json:"items"`
	Advance  int64    `json:"advance"`
	Warnings []string `json:"warnings"`
}

type match struct {
	Customer customer `json:"customer"`
	Score    int      `json:"score"`
	Reasons  []string `json:"reasons"`
}

type review struct {
	Draft       draft   `json:"draft"`
	Matches     []match `json:"matches"`
	Recommended int64   `json:"recommended"`
}

type confirmInput struct {
	draft
	CustomerID int64  `json:"customerId"`
	RequestID  string `json:"requestId"`
}

type paymentInput struct {
	Amount    int64  `json:"amount"`
	Method    string `json:"method"`
	RequestID string `json:"requestId"`
}

var india, _ = time.LoadLocation("Asia/Kolkata")

const dateLayout = "2006-01-02"
const maxAmount int64 = 100_000_000 // ₹10 lakh, stored in paise.

func today(now time.Time) string { return now.In(india).Format(dateLayout) }

func validDate(value string) bool {
	_, err := time.Parse(dateLayout, value)
	return err == nil && len(value) == len(dateLayout)
}

func (r *confirmInput) validate() (int64, error) {
	r.Name = strings.TrimSpace(r.Name)
	r.Address = strings.TrimSpace(r.Address)
	r.Landmark = strings.TrimSpace(r.Landmark)
	r.Service = strings.TrimSpace(r.Service)
	if r.RequestID == "" || len(r.RequestID) > 80 {
		return 0, errors.New("A valid confirmation ID is required.")
	}
	if r.CustomerID < 0 || (r.CustomerID == 0 && (r.Name == "" || (r.Address == "" && r.Landmark == ""))) {
		return 0, errors.New("Choose a customer or enter a name and address or landmark.")
	}
	if len(r.Name) > 120 || len(r.Address) > 300 || len(r.Landmark) > 200 || len(r.Notes) > 2000 {
		return 0, errors.New("Shorten the customer details or job notes.")
	}
	if r.Service == "" || len(r.Service) > 160 || !validDate(r.Date) {
		return 0, errors.New("Enter a service and a valid job date.")
	}
	if len(r.Items) == 0 || len(r.Items) > 20 {
		return 0, errors.New("Add between 1 and 20 invoice items.")
	}
	var total int64
	for i := range r.Items {
		r.Items[i].Label = strings.TrimSpace(r.Items[i].Label)
		entry := r.Items[i]
		if entry.Label == "" || len(entry.Label) > 160 || entry.Amount <= 0 || entry.Amount > maxAmount {
			return 0, fmt.Errorf("Enter a description and valid amount for item %d.", i+1)
		}
		total += entry.Amount
	}
	if total > maxAmount || r.Advance < 0 || r.Advance > total {
		return 0, errors.New("Advance must be between zero and the invoice total. Maximum total is ₹10 lakh.")
	}
	return total, nil
}
