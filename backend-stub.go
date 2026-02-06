package main

import (
	"encoding/json"
	"log"
	"net/http"
	"time"
)

type FeedAnalysisResult struct {
	FeedName         string   `json:"feed_name"`
	FeedAmountKg     float64  `json:"feed_amount_kg"`
	FeedingFrequency string   `json:"feeding_frequency"`
	ConfidenceScore  *float64 `json:"confidence_score,omitempty"`
}

type CO2CalculationResponse struct {
	TotalShrimps         int                `json:"total_shrimps"`
	FeedAnalysis         FeedAnalysisResult `json:"feed_analysis"`
	EstimatedDailyFeedKg float64            `json:"estimated_daily_feed_kg"`
	EstimatedTotalFeedKg float64            `json:"estimated_total_feed_kg"`
	CO2EmissionsKg       float64            `json:"co2_emissions_kg"`
}

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/", rootHandler)
	mux.HandleFunc("/health", healthHandler)
	mux.HandleFunc("/analyze-feed", analyzeFeedHandler)
	mux.HandleFunc("/calculate-co2", calculateCO2Handler)

	log.Println("Stub server running on :8000")
	log.Fatal(http.ListenAndServe(":8000", cors(mux)))
}

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "*")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		next.ServeHTTP(w, r)
	})
}

func rootHandler(w http.ResponseWriter, r *http.Request) {
	time.Sleep(time.Second)
	resp := map[string]any{
		"message": "Shrimp Farm CO₂ Calculator API (Go Stub)",
		"version": "1.0.0",
		"endpoints": map[string]string{
			"analyze_feed":  "/analyze-feed",
			"calculate_co2": "/calculate-co2",
			"health":        "/health",
		},
	}
	writeJSON(w, resp)
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	time.Sleep(time.Second)
	writeJSON(w, map[string]string{"status": "healthy"})
}

func analyzeFeedHandler(w http.ResponseWriter, r *http.Request) {

	time.Sleep(time.Second)
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	conf := 0.5
	resp := FeedAnalysisResult{
		FeedName:         "Stub Shrimp Feed",
		FeedAmountKg:     123.45,
		FeedingFrequency: "twice_per_day",
		ConfidenceScore:  &conf,
	}

	writeJSON(w, resp)
}

func calculateCO2Handler(w http.ResponseWriter, r *http.Request) {
	time.Sleep(time.Second)
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}

	conf := 0.5
	feed := FeedAnalysisResult{
		FeedName:         "Stub Shrimp Feed",
		FeedAmountKg:     123.45,
		FeedingFrequency: "twice_per_day",
		ConfidenceScore:  &conf,
	}

	resp := CO2CalculationResponse{
		TotalShrimps:         1000000,
		FeedAnalysis:         feed,
		EstimatedDailyFeedKg: 123.45,
		EstimatedTotalFeedKg: 14814,
		CO2EmissionsKg:       9999.99,
	}

	writeJSON(w, resp)
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}
