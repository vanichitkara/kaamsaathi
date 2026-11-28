package main

import (
	"errors"
	"fmt"
	"strings"
	"time"
)

var notFound = errors.New("This record could not be found.")
var conflict = errors.New("That request ID has already been used for another record.")

const customerObject = `json_object('id',c.id,'name',c.name,'address',c.address,'landmark',c.landmark)`
const customerKey = `json_object('id',id,'name',name,'address',address,'landmark',landmark,'aliases',aliases)`
const jobQuery = `SELECT json_object('id',j.id,'customer',` + customerObject + `,
 'service',j.service,'date',j.job_date,'notes',j.notes,'total',j.total,'paid',j.paid,
 'items',json(COALESCE((SELECT json_group_array(json_object('label',label,'amount',amount))
 FROM (SELECT * FROM items WHERE job_id=j.id ORDER BY id)), '[]')),
 'payments',json(COALESCE((SELECT json_group_array(json_object('id',id,'amount',amount,'method',method,'date',paid_on))
 FROM (SELECT * FROM payments WHERE job_id=j.id ORDER BY id DESC)), '[]')))
 FROM balances j JOIN customers c ON c.id=j.customer_id`

func (d *database) customers() ([]customer, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	type storedCustomer struct {
		customer
		StoredAliases string `json:"aliases"`
	}
	records, err := queryRows[storedCustomer](d, "SELECT "+customerKey+" FROM customers ORDER BY id")
	if err != nil {
		return nil, err
	}
	list := make([]customer, len(records))
	for i, row := range records {
		list[i] = row.customer
		list[i].Aliases = row.StoredAliases
	}
	return list, nil
}

func (d *database) listJobs() ([]job, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return queryRows[job](d, jobQuery+" ORDER BY j.job_date DESC, j.id DESC")
}

func (d *database) job(id int64) (job, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.loadJob(id)
}

func (d *database) loadJob(id int64) (job, error) {
	rows, err := queryRows[job](d, jobQuery+" WHERE j.id=?", id)
	if err != nil {
		return job{}, err
	}
	if len(rows) == 0 {
		return job{}, notFound
	}
	return rows[0], nil
}

type rowID struct {
	ID int64 `json:"id"`
}

func insertID(d *database, sql string, args ...any) (int64, error) {
	rows, err := queryRows[rowID](d, sql+" RETURNING json_object('id',id)", args...)
	if err != nil {
		return 0, err
	}
	if len(rows) != 1 {
		return 0, errors.New("expected exactly one row from insert")
	}
	return rows[0].ID, nil
}

func objectID(d *database, sql string, value any) (int64, error) {
	rows, err := queryRows[rowID](d, sql, value)
	if err != nil || len(rows) == 0 {
		return 0, err
	}
	return rows[0].ID, nil
}

func identity(name, address, landmark string) string {
	return nameOf(name) + "|" + normalize(address) + "|" + normalize(landmark)
}

func (d *database) confirm(input confirmInput) (job, error) {
	total, err := input.validate()
	if err != nil {
		return job{}, invalid(err.Error())
	}
	var record job
	err = d.transaction(func() error {
		id, err := objectID(d, "SELECT json_object('id',id) FROM jobs WHERE request_id=?", input.RequestID)
		if err != nil {
			return err
		}
		if id == 0 {
			id, err = d.insertJob(input, total)
			if err != nil {
				return err
			}
		}
		record, err = d.loadJob(id)
		return err
	})
	return record, err
}

func (d *database) insertJob(input confirmInput, total int64) (int64, error) {
	customerID := input.CustomerID
	if customerID == 0 {
		key := identity(input.Name, input.Address, input.Landmark)
		id, err := insertID(d, `INSERT INTO customers (name,address,landmark,identity) VALUES (?,?,?,?)
			ON CONFLICT(identity) DO UPDATE SET identity=excluded.identity`, input.Name, input.Address, input.Landmark, key)
		if err != nil {
			return 0, err
		}
		customerID = id
	} else {
		id, err := objectID(d, "SELECT json_object('id',id) FROM customers WHERE id=?", customerID)
		if err != nil {
			return 0, err
		}
		if id == 0 {
			return 0, notFound
		}
	}
	id, err := insertID(d, `INSERT INTO jobs(customer_id,service,job_date,notes,total,request_id)
		VALUES(?,?,?,?,?,?)`, customerID, input.Service, input.Date, input.Notes, total, input.RequestID)
	if err != nil {
		return 0, err
	}
	for _, entry := range input.Items {
		if err := d.exec("INSERT INTO items(job_id,label,amount) VALUES(?,?,?)", id, entry.Label, entry.Amount); err != nil {
			return 0, err
		}
	}
	if input.Advance > 0 {
		err = d.exec("INSERT INTO payments(job_id,amount,method,paid_on,request_id) VALUES(?,?,'Advance',?,?)",
			id, input.Advance, input.Date, "advance:"+input.RequestID)
	}
	return id, err
}

func (d *database) recordPayment(id int64, input paymentInput, now time.Time) (job, error) {
	if input.Amount <= 0 || input.Amount > maxAmount || input.RequestID == "" || len(input.RequestID) > 80 {
		return job{}, invalid("Enter a valid payment amount.")
	}
	if input.Method != "UPI" && input.Method != "Cash" && input.Method != "Bank transfer" {
		return job{}, invalid("Choose a payment method.")
	}
	var current job
	err := d.transaction(func() error {
		var err error
		current, err = d.loadJob(id)
		if err != nil {
			return err
		}
		key := "payment:" + input.RequestID
		existing, err := queryRows[struct {
			JobID  int64  `json:"jobId"`
			Amount int64  `json:"amount"`
			Method string `json:"method"`
		}](d, `SELECT json_object('jobId',job_id,'amount',amount,'method',method)
		 FROM payments WHERE request_id=?`, key)
		if err != nil {
			return err
		}
		if len(existing) != 0 {
			saved := existing[0]
			if saved.JobID != id || saved.Amount != input.Amount || saved.Method != input.Method {
				return conflict
			}
			return nil
		}
		if input.Amount > current.Total-current.Paid {
			return invalid("Payment is higher than the outstanding balance.")
		}
		if err := d.exec("INSERT INTO payments(job_id,amount,method,paid_on,request_id) VALUES(?,?,?,?,?)",
			id, input.Amount, input.Method, today(now), key); err != nil {
			return err
		}
		if current.Paid+input.Amount == current.Total {
			if err := d.exec("UPDATE reminders SET done=1 WHERE job_id=?", id); err != nil {
				return err
			}
		}
		current, err = d.loadJob(id)
		return err
	})
	return current, err
}

func (d *database) listReminders() ([]reminder, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	return queryRows[reminder](d, `SELECT json_object('id',r.id,'jobId',j.id,'name',c.name,
	 'service',j.service,'due',r.due_date,'balance',j.total-j.paid,
	 'done', json(CASE r.done WHEN 1 THEN 'true' ELSE 'false' END))
	 FROM reminders r JOIN balances j ON j.id=r.job_id JOIN customers c ON c.id=j.customer_id
	 ORDER BY r.done,r.due_date,r.id`)
}

func (d *database) setReminder(id int64, due string, now time.Time) error {
	if !validDate(due) || due < today(now) {
		return invalid("Choose today or a future date.")
	}
	return d.transaction(func() error {
		record, err := d.loadJob(id)
		if err != nil {
			return err
		}
		if record.Paid == record.Total {
			return invalid("This invoice is already paid.")
		}
		return d.exec("INSERT INTO reminders(job_id,due_date) VALUES(?,?) ON CONFLICT(job_id,due_date) DO NOTHING", id, due)
	})
}

func (d *database) completeReminder(id int64) error {
	return d.transaction(func() error {
		found, err := objectID(d, "SELECT json_object('id',id) FROM reminders WHERE id=?", id)
		if err != nil {
			return err
		}
		if found == 0 {
			return notFound
		}
		return d.exec("UPDATE reminders SET done=1 WHERE id=?", id)
	})
}

func (d *database) seed(now time.Time) error {
	return d.transaction(func() error {
		seeded, err := queryRows[rowID](d, `SELECT '{"id":1}' FROM metadata WHERE key='demo-v1'`)
		if err != nil || len(seeded) > 0 {
			return err
		}
		fake := []customer{
			{Name: "Sharma ji", Address: "B-12, Lajpat Nagar", Landmark: "Shiv Mandir", Aliases: "sharma|शर्मा|शर्मा जी"},
			{Name: "Sharma ji", Address: "D-42, Amar Colony", Landmark: "Central Park", Aliases: "sharma|शर्मा|शर्मा जी"},
			{Name: "Mehta ji", Address: "A-32, Defence Colony", Landmark: "Post Office", Aliases: "mehta|मेहता|मेहता जी"},
			{Name: "Gupta ji", Address: "C-8, South Extension", Landmark: "Green Park Metro", Aliases: "gupta|गुप्ता|गुप्ता जी"},
			{Name: "Verma ji", Address: "E-6, Greater Kailash", Landmark: "M Block Market", Aliases: "verma|वर्मा|वर्मा जी"},
		}
		ids := make([]int64, len(fake))
		for i, c := range fake {
			ids[i], err = insertID(d, `INSERT INTO customers(name,address,landmark,aliases,identity)
			 VALUES(?,?,?,?,?) ON CONFLICT(identity) DO UPDATE SET aliases=excluded.aliases`,
				c.Name, c.Address, c.Landmark, c.Aliases, identity(c.Name, c.Address, c.Landmark))
			if err != nil {
				return err
			}
		}
		examples := []struct {
			index, ago   int
			service      string
			amount, paid int64
		}{
			{2, 0, "Switchboard repair", 85000, 50000},
			{3, 1, "LED light installation", 120000, 120000},
			{1, 2, "Wiring inspection", 65000, 0},
			{4, 3, "Socket replacement", 45000, 45000},
		}
		for i, v := range examples {
			receipt := confirmInput{
				draft: draft{Service: v.service, Date: today(now.In(india).AddDate(0, 0, -v.ago)),
					Items: []item{{v.service, v.amount}}, Advance: v.paid},
				CustomerID: ids[v.index], RequestID: fmt.Sprintf("seed-%d", i),
			}
			id, err := d.insertJob(receipt, v.amount)
			if err != nil {
				return err
			}
			if v.paid < v.amount {
				if err := d.exec("INSERT INTO reminders(job_id,due_date) VALUES(?,?)", id, today(now.In(india).AddDate(0, 0, -i/2))); err != nil {
					return err
				}
			}
		}
		return d.exec("INSERT INTO metadata(key) VALUES('demo-v1')")
	})
}

func filterJobs(jobs []job, search string) []job {
	if strings.TrimSpace(search) == "" {
		return jobs
	}
	q := normalize(search)
	filtered := []job{}
	for _, j := range jobs {
		fields := normalize(j.Customer.Name + " " + j.Customer.Address + " " + j.Customer.Landmark + " " + j.Service)
		if strings.Contains(fields, q) {
			filtered = append(filtered, j)
		}
	}
	return filtered
}
