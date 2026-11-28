package main

import (
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"
)

type namedPattern struct {
	label string
	re    *regexp.Regexp
}

func pattern(label, expression string) namedPattern {
	return namedPattern{label, regexp.MustCompile(expression)}
}

var services = []namedPattern{
	pattern("Fan installation", `(?:fan|पंखा|पंखे|pankha) (?:installation|install|lagaya|लगाया)`),
	pattern("Fan repair", `fan repair|ceiling fan|pankha|पंखा|पंखे`),
	pattern("Switchboard repair", `switch ?board|स्विच ?बोर्ड`),
	pattern("Wiring repair", `wiring|वायरिंग|तार`),
	pattern("Light installation", `led light|light installation|लाइट|ट्यूबलाइट`),
	pattern("Electrical repair", `electric(?:al)? repair|बिजली का काम`),
}

var chargePatterns = []namedPattern{
	pattern("Labour", `labou?r(?: charge[s]?)?|mazdoori|majduri|मज़दूरी|मजदूरी|लेबर|service charge[s]?`),
	pattern("Capacitor", `capacitor|कैपेसिटर|कपैसिटर|कपैसटर`),
	pattern("Materials", `material[s]?|samaan|सामान|पार्ट्स|parts`),
	pattern("Switch", `switch(?:es)?|स्विच`),
	pattern("Wire", `wire|वायर|तार`),
	pattern("Visit charge", `visit(?: charge[s]?)?|विज़िट|विजिट`),
	pattern("advance", `advance|received|paid|jama|एडवांस|अडवांस|अग्रिम|मिले|मिला|जमा|दिए`),
	pattern("total", `total|कुल|टोटल`),
}

var landmarkAliases = map[string][]string{
	"Shiv Mandir":      {"शिव मंदिर", "shiv temple", "shiv mandir"},
	"Central Park":     {"सेंट्रल पार्क", "सेंट्रल पार्क़", "central park"},
	"Post Office":      {"पोस्ट ऑफिस", "डाकघर", "post office"},
	"Green Park Metro": {"ग्रीन पार्क मेट्रो"},
	"M Block Market":   {"एम ब्लॉक मार्केट"},
}

func hasLandmark(text, landmark string) bool {
	if positiveCue(text, normalize(landmark)) {
		return true
	}
	for _, alias := range landmarkAliases[landmark] {
		if positiveCue(text, normalize(alias)) {
			return true
		}
	}
	return false
}

func positiveCue(text, phrase string) bool {
	if phrase == "" {
		return false
	}
	padded := " " + text + " "
	key := " " + phrase + " "
	for offset := 0; offset < len(padded); {
		start := strings.Index(padded[offset:], key)
		if start < 0 {
			break
		}
		start += offset
		end := start + len(key)
		before, after := padded[:start+1], padded[end:]
		if !strings.HasSuffix(before, " not ") && !strings.HasPrefix(after, "nahi ") && !strings.HasPrefix(after, "नहीं ") {
			return true
		}
		offset = end - 1
	}
	return false
}

func addressHint(text, address string) string {
	if positiveCue(text, normalize(address)) {
		return address
	}
	for _, part := range strings.Split(address, ",") {
		part = strings.TrimSpace(part)
		n := normalize(part)
		if strings.Contains(n, " ") && positiveCue(text, n) {
			return part
		}
	}
	return ""
}

var (
	digits        = strings.NewReplacer("०", "0", "१", "1", "२", "2", "३", "3", "४", "4", "५", "5", "६", "6", "७", "7", "८", "8", "९", "9")
	numericMoney  = regexp.MustCompile(`[0-9]+(?:,[0-9]{2,3})*(?:\.[0-9]+)?`)
	isoDate       = regexp.MustCompile(`[0-9]{4}-[0-9]{2}-[0-9]{2}`)
	honourName    = regexp.MustCompile(`(?i)([\pL\pM][\pL\pM'-]*)\s+(?:ji|जी)(?:\s|[,।.]|$)`)
	nearLandmark  = regexp.MustCompile(`(?i)(?:\bnear |\blandmark\s*[:=]\s*|लैंडमार्क\s*[:=]\s*)([^,;.।\n]{2,70})`)
	addressLabel  = regexp.MustCompile(`(?i)(?:\baddress|पता)\s*[:=]\s*([^,;.।\n]{2,100})`)
	blockAddress  = regexp.MustCompile(`(?i)\b(?:block|sector|gali|flat|house)\s*[-#]?\s*(?:[a-z]-?[0-9]+|[0-9]+|[a-z]\b)`)
	sentenceBreak = regexp.MustCompile(`[,;।\n]|\.(?:\s|$)`)
)

var spokenValues = map[string]int64{
	"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
	"twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
	"ek": 1, "do": 2, "teen": 3, "tin": 3, "char": 4, "chaar": 4, "paanch": 5, "panch": 5, "chhe": 6, "saat": 7, "aath": 8, "nau": 9,
	"das": 10, "bees": 20, "tees": 30, "chalis": 40, "chaalis": 40, "pachas": 50, "pachaas": 50, "saath": 60, "sattar": 70, "assi": 80, "nabbe": 90,
	"एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "सात": 7, "आठ": 8, "नौ": 9,
	"दस": 10, "बीस": 20, "तीस": 30, "चालीस": 40, "पचास": 50, "साठ": 60, "सत्तर": 70, "अस्सी": 80, "नब्बे": 90,
	"sau": 100, "so": 100, "hundred": 100, "सौ": 100,
	"hazar": 1000, "hazaar": 1000, "thousand": 1000, "हजार": 1000, "हज़ार": 1000,
}
var wordToken = regexp.MustCompile(`[\pL\pM]+`)
var currencySuffix = regexp.MustCompile(`(?i)^\s*(?:rupees?\b|rs\b|rupaye\b|रुपये|रुपए|रुपया)`)

func normalize(value string) string {
	return strings.Join(strings.FieldsFunc(strings.ToLower(digits.Replace(value)), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsDigit(r) && !unicode.IsMark(r)
	}), " ")
}

func includes(text, phrase string) bool {
	return phrase != "" && strings.Contains(" "+text+" ", " "+phrase+" ")
}

func nameOf(value string) string {
	n := normalize(value)
	n = strings.TrimSuffix(strings.TrimSuffix(n, " ji"), " जी")
	return n
}

func matchesFor(d draft, customers []customer) ([]match, int64) {
	result := []match{}
	name := nameOf(d.Name)
	if name == "" {
		return result, 0
	}
	for _, c := range customers {
		aliases := append(strings.Split(c.Aliases, "|"), c.Name)
		same := false
		for _, alias := range aliases {
			if name == nameOf(alias) {
				same = true
				break
			}
		}
		if !same {
			continue
		}
		m := match{c, 10, []string{"Name matches"}}
		if proximity(d.Address, c.Address) || addressHint(normalize(d.Address), c.Address) != "" {
			m.Score += 45
			m.Reasons = append(m.Reasons, "Address matches")
		}
		if proximity(d.Landmark, c.Landmark) || hasLandmark(normalize(d.Landmark), c.Landmark) {
			m.Score += 55
			m.Reasons = append(m.Reasons, "Landmark matches")
		}
		result = append(result, m)
	}
	sort.SliceStable(result, func(i, j int) bool { return result[i].Score > result[j].Score })
	if len(result) > 0 && result[0].Score > 10 && (len(result) == 1 || result[0].Score > result[1].Score) {
		// A landmark pointing to one record and an address pointing to another require a human choice.
		if result[0].Score == 110 || len(result) == 1 || result[1].Score == 10 {
			return result, result[0].Customer.ID
		}
	}
	return result, 0
}

func proximity(a, b string) bool {
	a, b = normalize(a), normalize(b)
	// A one-word hint such as “park” cannot resolve a duplicate customer.
	return a == b && a != "" || (strings.Contains(a, " ") && includes(b, a)) || (strings.Contains(b, " ") && includes(a, b))
}

func longer(current, candidate string) string {
	if len(candidate) > len(current) {
		return candidate
	}
	return current
}

type charge struct {
	label      string
	start, end int
}

type observedAmount struct {
	value      int64
	start, end int
	explicit   bool
}

func scanAmounts(text string) []observedAmount {
	var amounts []observedAmount
	for _, span := range numericMoney.FindAllStringIndex(text, -1) {
		raw := strings.ReplaceAll(text[span[0]:span[1]], ",", "")
		whole, cents, _ := strings.Cut(raw, ".")
		rupees, err := strconv.ParseInt(whole, 10, 64)
		if err != nil || rupees > maxAmount/100 || len(cents) > 2 {
			continue
		}
		paisa, _ := strconv.ParseInt((cents + "00")[:2], 10, 64)
		explicit := strings.HasSuffix(strings.TrimSpace(text[:span[0]]), "₹") || currencySuffix.MatchString(text[span[1]:])
		amounts = append(amounts, observedAmount{rupees*100 + paisa, span[0], span[1], explicit})
	}
	words := wordToken.FindAllStringIndex(text, -1)
	for i := 0; i < len(words); {
		begin := i
		var total, group int64
		hasScale := false
		for i < len(words) {
			w := words[i]
			value, recognized := spokenValues[text[w[0]:w[1]]]
			if !recognized || (i > begin && strings.TrimSpace(text[words[i-1][1]:w[0]]) != "") {
				break
			}
			switch value {
			case 100:
				group = max(1, group) * value
				hasScale = true
			case 1000:
				total += max(1, group) * value
				group = 0
				hasScale = true
			default:
				group += value
			}
			i++
		}
		if i == begin {
			i++
			continue
		}
		start, end := words[begin][0], words[i-1][1]
		explicit := currencySuffix.MatchString(text[end:])
		if hasScale || explicit {
			amounts = append(amounts, observedAmount{(total + group) * 100, start, end, explicit})
		}
	}
	sort.Slice(amounts, func(i, j int) bool { return amounts[i].start < amounts[j].start })
	return amounts
}

func nearestCharge(text string, amount observedAmount, labels []charge) string {
	var before, after charge
	beforeDistance, afterDistance := 61, 61
	for _, label := range labels {
		if label.end <= amount.start {
			gap := text[label.end:amount.start]
			if !sentenceBreak.MatchString(gap) && len(gap) < beforeDistance {
				before, beforeDistance = label, len(gap)
			}
		}
		if label.start >= amount.end {
			gap := text[amount.end:label.start]
			if !sentenceBreak.MatchString(gap) && len(gap) < afterDistance {
				after, afterDistance = label, len(gap)
			}
		}
	}
	if after.label == "advance" && (afterDistance <= beforeDistance || amount.explicit && beforeDistance > 8) {
		return after.label
	}
	if beforeDistance <= afterDistance && before.label != "" {
		return before.label
	}
	return after.label
}

func parseCharges(raw string, d *draft) {
	text := strings.ToLower(digits.Replace(raw))
	// Preserve label positions while masking dates, phone numbers and house tokens.
	masked := text
	for _, re := range []*regexp.Regexp{isoDate, blockAddress, regexp.MustCompile(`[0-9]{9,}`)} {
		masked = re.ReplaceAllStringFunc(masked, func(s string) string { return strings.Repeat(" ", len(s)) })
	}
	var labels []charge
	for _, p := range chargePatterns {
		for _, span := range p.re.FindAllStringIndex(masked, -1) {
			before, _ := utf8.DecodeLastRuneInString(masked[:span[0]])
			after, _ := utf8.DecodeRuneInString(masked[span[1]:])
			word := func(r rune) bool { return unicode.IsLetter(r) || unicode.IsMark(r) }
			if !word(before) && !word(after) {
				labels = append(labels, charge{p.label, span[0], span[1]})
			}
		}
	}
	var statedTotal int64
	observed := map[string]int64{}
	for _, amount := range scanAmounts(masked) {
		prefix := strings.TrimSpace(masked[:amount.start])
		if strings.HasSuffix(strings.TrimSpace(strings.TrimSuffix(prefix, "₹")), "-") {
			d.Warnings = append(d.Warnings, "A negative or unclear amount needs a manual check.")
			continue
		}
		if amount.value > maxAmount {
			d.Warnings = append(d.Warnings, "An amount exceeds the prototype limit. Check it manually.")
			continue
		}
		label := nearestCharge(text, amount, labels)
		if previous, found := observed[label]; label != "" && found && previous != amount.value {
			d.Warnings = append(d.Warnings, "More than one amount was heard for the same charge. Check which is correct.")
		}
		observed[label] = amount.value
		switch label {
		case "advance":
			d.Advance = amount.value
		case "total":
			statedTotal = amount.value
		case "":
			if amount.explicit {
				d.Warnings = append(d.Warnings, "An amount has no charge label. Check the invoice items.")
			}
		default:
			writeItem(d, item{label, amount.value})
		}
	}
	if statedTotal > 0 && len(d.Items) == 0 {
		d.Items = append(d.Items, item{"Service", statedTotal})
	} else if statedTotal > 0 && statedTotal != draftTotal(*d) {
		d.Warnings = append(d.Warnings, "The spoken total differs from the item sum. Check the charges.")
	}
}

func writeItem(d *draft, value item) {
	for i, entry := range d.Items {
		if strings.EqualFold(entry.Label, value.Label) {
			d.Items[i] = value
			return
		}
	}
	d.Items = append(d.Items, value)
}

func draftTotal(d draft) int64 {
	var sum int64
	for _, entry := range d.Items {
		sum += entry.Amount
	}
	return sum
}

func extract(transcript string, customers []customer, now time.Time) draft {
	raw := digits.Replace(transcript)
	n := normalize(raw)
	d := draft{Date: today(now), Items: []item{}, Warnings: []string{}}
	findCustomerHints(raw, n, customers, &d)
	for _, known := range services {
		if known.re.MatchString(n) {
			d.Service = known.label
			break
		}
	}
	readDate(raw, n, &d, now)
	parseCharges(raw, &d)
	return d
}

func findCustomerHints(raw, n string, customers []customer, d *draft) {
	for _, c := range customers {
		for _, alias := range append(strings.Split(c.Aliases, "|"), c.Name) {
			if includes(n, normalize(alias)) && len(c.Name) >= len(d.Name) {
				d.Name = c.Name
			}
		}
		if hint := addressHint(n, c.Address); hint != "" {
			d.Address = longer(d.Address, hint)
		}
		if hasLandmark(n, c.Landmark) {
			d.Landmark = longer(d.Landmark, c.Landmark)
		}
	}
	if d.Name == "" {
		if m := honourName.FindStringSubmatch(raw); m != nil {
			d.Name = m[1] + " ji"
		}
	}
	if d.Address == "" {
		if m := addressLabel.FindStringSubmatch(raw); m != nil {
			d.Address = strings.TrimSpace(m[1])
		} else {
			d.Address = blockAddress.FindString(raw)
		}
	}
	if d.Landmark == "" {
		if m := nearLandmark.FindStringSubmatch(raw); m != nil {
			d.Landmark = strings.TrimSpace(m[1])
		}
	}
}

func readDate(raw, normalized string, d *draft, now time.Time) {
	if date := isoDate.FindString(raw); date != "" {
		if validDate(date) {
			d.Date = date
		} else {
			d.Warnings = append(d.Warnings, "Check the job date.")
		}
		return
	}
	if includes(normalized, "yesterday") || includes(normalized, "बीते कल") {
		d.Date = today(now.In(india).AddDate(0, 0, -1))
	} else if includes(normalized, "kal") || includes(normalized, "कल") {
		d.Warnings = append(d.Warnings, "‘Kal’ can mean yesterday or tomorrow. Check the job date.")
	}
}

var advanceMarker = regexp.MustCompile(`(?i)advance|received|paid|jama|एडवांस|अडवांस|अग्रिम|मिले|मिला|जमा|दिए`)

func correct(existing draft, transcript string, customers []customer, now time.Time) draft {
	delta := extract(transcript, customers, now)
	existing.Warnings = delta.Warnings
	if delta.Name != "" && nameOf(delta.Name) != nameOf(existing.Name) {
		existing.Name, existing.Address, existing.Landmark = delta.Name, "", ""
	}
	if delta.Address != "" {
		if delta.Landmark == "" && !proximity(delta.Address, existing.Address) {
			existing.Landmark = ""
		}
		existing.Address = delta.Address
	}
	if delta.Landmark != "" {
		existing.Landmark = delta.Landmark
		if delta.Address == "" {
			existing.Address = ""
		}
	}
	if delta.Service != "" {
		existing.Service = delta.Service
	}
	n := normalize(transcript)
	dateChanged := delta.Date != today(now) || (validDate(isoDate.FindString(digits.Replace(transcript)))) || includes(n, "aaj") || includes(n, "आज") || includes(n, "today")
	if dateChanged {
		existing.Date = delta.Date
	}
	for _, charge := range delta.Items {
		writeItem(&existing, charge)
	}
	if delta.Advance != 0 || (advanceMarker.MatchString(transcript) && regexp.MustCompile(`(?:^|\s)(?:0|zero|shunya|शून्य)(?:\s|$)`).MatchString(n)) {
		existing.Advance = delta.Advance
	}
	if delta.Name == "" && delta.Address == "" && delta.Landmark == "" && delta.Service == "" &&
		len(delta.Items) == 0 && !advanceMarker.MatchString(transcript) && !dateChanged && len(existing.Warnings) == 0 {
		existing.Warnings = append(existing.Warnings, "No supported correction was found. You can edit any field directly.")
	}
	return existing
}

func makeReview(d draft, customers []customer) review {
	if d.Name == "" || d.Service == "" || len(d.Items) == 0 {
		d.Warnings = append(d.Warnings, "Fill in any missing customer, service or charge details before confirming.")
	}
	if d.Advance > draftTotal(d) {
		d.Warnings = append(d.Warnings, "The advance exceeds the invoice total. Check the amounts.")
	}
	matches, recommended := matchesFor(d, customers)
	return review{d, matches, recommended}
}
