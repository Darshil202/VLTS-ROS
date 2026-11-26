# Optional shortcuts for people who have `make`. Everything just calls npm,
# so Windows users can skip this file and use `npm run setup` / `npm start`.
.PHONY: setup start full docker docker-full routing stop logs test reset-db
setup:    ; npm run setup
start:    ; npm start
full:     ; npm run start:full
docker:   ; npm run start:docker
docker-full: ; npm run start:docker:full
routing:  ; npm run setup:routing
stop:     ; npm run stop
logs:     ; npm run logs
test:     ; npm test
reset-db: ; npm run reset-db
