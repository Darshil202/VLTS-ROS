"""Importing this package registers every table on Base.metadata."""
from vlts.models.access import AuditLog, RefreshToken, Role, User
from vlts.models.analytics import (
    DeviationSegment, ModelRun, PerformanceMetric, Recommendation, TripAnalysis, WeatherObservation,
)
from vlts.models.godown import Godown, OdPair
from vlts.models.route import (
    Route, RouteReport, RouteSegment, RouteStat, RouteTimeStat, RouteToll, RouteWeatherStat, Toll,
)
from vlts.models.trip import GeofenceEventRow, GpsPoint, Transporter, Trip, TripStop, Vehicle

__all__ = [n for n in dir() if n[0].isupper()]
