.PHONY: fe be frontend backend help

default: help

help:
	@echo "make fe - run frontend"
	@echo "make be - run backend"

fe: frontend
be: backend

frontend:
	cd frontend && bun run dev

backend:
	cd backend && uv run main.py
