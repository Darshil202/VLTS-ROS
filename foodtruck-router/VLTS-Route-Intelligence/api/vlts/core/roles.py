"""Role names. These slugs are what is stored in roles.name and sent to the frontend."""
ADMIN = "admin"
PLANNER = "planner"
MONITORING_OFFICER = "monitoring_officer"
GODOWN_MANAGER = "godown_manager"
FCI_PERSONNEL = "fci_personnel"
TRANSPORTER = "transporter"

ROLE_DESCRIPTIONS = {
    ADMIN: "Admin: manages users, godowns, settings and model retraining. Full access.",
    PLANNER: "Official / Planner: all routes, recommendations, analytics and reports.",
    MONITORING_OFFICER: "Monitoring Officer: trip analysis, deviations and trip monitoring.",
    GODOWN_MANAGER: "Godown Manager: only trips and godowns linked to their own godown.",
    FCI_PERSONNEL: "FCI Personnel: read-only, limited to their own godowns.",
    TRANSPORTER: "Transporter: only their own vehicles and trips.",
}
ALL_ROLES = tuple(ROLE_DESCRIPTIONS)

# roles whose users must be tied to one godown / one transporter
GODOWN_SCOPED = {GODOWN_MANAGER, FCI_PERSONNEL}
TRANSPORTER_SCOPED = {TRANSPORTER}
