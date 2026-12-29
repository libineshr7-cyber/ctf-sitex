from flask_restx import Resource

from CTFplatform.api.v1.statistics import statistics_namespace
from CTFplatform.models import Teams
from CTFplatform.utils.decorators import admins_only


@statistics_namespace.route("/teams")
class TeamStatistics(Resource):
    @admins_only
    def get(self):
        registered = Teams.query.count()
        data = {"registered": registered}
        return {"success": True, "data": data}
