package main

import (
	"reflect"
	"testing"
	"time"
)

var clock = time.Date(2026, 11, 27, 20, 0, 0, 0, time.UTC)
var duplicates = []customer{
	{ID: 1, Name: "Sharma ji", Address: "B-12, Lajpat Nagar", Landmark: "Shiv Mandir", Aliases: "sharma|शर्मा|शर्मा जी"},
	{ID: 2, Name: "Sharma ji", Address: "D-42, Amar Colony", Landmark: "Central Park", Aliases: "sharma|शर्मा|शर्मा जी"},
}

func TestExtract(t *testing.T) {
	cases := []struct {
		name, text, date string
		recommended      int64
	}{
		{"Hinglish", "Aaj Shiv Mandir ke paas Sharma ji ke ghar fan repair kiya. Labour ₹350, capacitor ₹180, ₹300 advance mila.", "2026-11-28", 1},
		{"Hindi words", "आज शिव मंदिर के पास शर्मा जी के घर पंखा ठीक किया। मज़दूरी तीन सौ पचास रुपये, कैपेसिटर एक सौ अस्सी रुपये, तीन सौ रुपये एडवांस मिले।", "2026-11-28", 1},
		{"Hindi numerals", "शर्मा जी का पंखा ठीक किया। लेबर ३५०, कैपेसिटर १८०, ३०० एडवांस।", "2026-11-28", 0},
		{"English/address only", "Yesterday fan repair for Sharma ji at D-42, Amar Colony. Labor 350. Capacitor 180. Received 300.", "2026-11-27", 2},
	}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			r := makeReview(extract(tt.text, duplicates, clock), duplicates)
			want := []item{{"Labour", 35000}, {"Capacitor", 18000}}
			if r.Draft.Name != "Sharma ji" || r.Draft.Service != "Fan repair" || r.Draft.Date != tt.date ||
				!reflect.DeepEqual(r.Draft.Items, want) || r.Draft.Advance != 30000 || draftTotal(r.Draft) != 53000 {
				t.Fatalf("unexpected draft %+v", r.Draft)
			}
			if len(r.Matches) != 2 || r.Recommended != tt.recommended {
				t.Fatalf("unexpected matches %+v, recommended %d", r.Matches, r.Recommended)
			}
		})
	}
}

func TestCorrectionAndAmbiguity(t *testing.T) {
	initial := extract("Yesterday fan repair for Sharma ji at D-42, Amar Colony near Central Park. Labour 350, capacitor 180, advance 300.", duplicates, clock)
	changed := correct(initial, "Labour 400 kar do. Advance zero.", duplicates, clock)
	if len(changed.Items) != 2 || changed.Items[0].Amount != 40000 || changed.Advance != 0 ||
		changed.Name != initial.Name || changed.Address != initial.Address || changed.Date != initial.Date {
		t.Fatalf("unexpected correction %+v", changed)
	}
	location := correct(changed, "Shiv Mandir wala customer", duplicates, clock)
	if location.Address != "" || location.Landmark != "Shiv Mandir" || makeReview(location, duplicates).Recommended != 1 {
		t.Fatalf("contradictory customer hint %+v", location)
	}
	noise := correct(location, "lots of background noise", duplicates, clock)
	if len(noise.Warnings) == 0 || !reflect.DeepEqual(noise.Items, location.Items) {
		t.Fatalf("unrecognized correction should preserve charges: %+v", noise)
	}
	matches, id := matchesFor(draft{Name: "Sharma ji", Landmark: "park"}, duplicates)
	if len(matches) != 2 || id != 0 {
		t.Fatalf("weak hint unexpectedly resolved: %+v", matches)
	}
	unknown := makeReview(extract("Kal kuch kaam kiya. ₹530.", nil, clock), nil)
	if len(unknown.Draft.Items) != 0 || len(unknown.Draft.Warnings) != 3 {
		t.Fatalf("expected ambiguity warnings: %+v", unknown.Draft)
	}
	brief := extract("Labour ₹350.25, capacitor ₹180, total ₹500.", nil, clock)
	if len(brief.Warnings) != 1 || draftTotal(brief) != 53025 {
		t.Fatalf("decimal and total discrepancy: %+v", brief)
	}
}

func TestConflictingLocationAndNegatedLandmark(t *testing.T) {
	ambiguous := makeReview(extract("Sharma ji from Lajpat Nagar near Central Park", duplicates, clock), duplicates)
	if ambiguous.Recommended != 0 || ambiguous.Draft.Address != "Lajpat Nagar" {
		t.Fatalf("contradictory address and landmark: %+v", ambiguous)
	}
	fixed := correct(ambiguous.Draft, "Central Park nahi, Shiv Mandir wale Sharma ji", duplicates, clock)
	if fixed.Landmark != "Shiv Mandir" || makeReview(fixed, duplicates).Recommended != 1 {
		t.Fatalf("did not resolve a corrected landmark: %+v", fixed)
	}
	unclear := extract("Labour ₹350 or ₹450", nil, clock)
	if len(unclear.Warnings) == 0 {
		t.Fatal("expected multiple amounts to prompt review")
	}
}
