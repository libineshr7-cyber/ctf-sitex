from flask import Blueprint, redirect, render_template, request, url_for
from flask_babel import lazy_gettext as _l

from CTFplatform.constants.config import ChallengeVisibilityTypes, Configs
from CTFplatform.utils.config import is_teams_mode
from CTFplatform.utils.dates import ctf_ended, ctf_paused, ctf_started
from CTFplatform.utils.decorators import (
    during_ctf_time_only,
    require_complete_profile,
    require_verified_emails,
)
from CTFplatform.utils.decorators.visibility import check_challenge_visibility
from CTFplatform.utils.helpers import get_errors, get_infos
from CTFplatform.utils.user import authed, get_current_team

challenges = Blueprint("challenges", __name__)

DOMAIN_ROUTES = {
    "/osint": "osint",
    "/steganography": "stego",
    "/cryptography": "crypto",
    "/digital-forensics": "forensics",
    "/networking": "networking",
    "/web": "web",
    "/pwn-misc": "pwn_misc",
}


def _render_challenges_page(active_domain=None):
    if (
        Configs.challenge_visibility == ChallengeVisibilityTypes.PUBLIC
        and authed() is False
    ):
        pass
    else:
        if is_teams_mode() and get_current_team() is None:
            return redirect(url_for("teams.private", next=request.full_path))

    infos = get_infos()
    errors = get_errors()

    if Configs.challenge_visibility == ChallengeVisibilityTypes.ADMINS:
        infos.append(_l("Challenge Visibility is set to Admins Only"))

    if ctf_started() is False:
        errors.append(_l("%(ctf_name)s has not started yet", ctf_name=Configs.ctf_name))

    if ctf_paused() is True:
        infos.append(_l("%(ctf_name)s is paused", ctf_name=Configs.ctf_name))

    if ctf_ended() is True:
        infos.append(_l("%(ctf_name)s has ended", ctf_name=Configs.ctf_name))

    return render_template(
        "challenges.html",
        infos=infos,
        errors=errors,
        active_domain=active_domain,
    )


@challenges.route("/challenges", methods=["GET"])
@require_complete_profile
@during_ctf_time_only
@require_verified_emails
@check_challenge_visibility
def listing():
    return _render_challenges_page(active_domain=None)


@challenges.route("/osint", methods=["GET"], defaults={"active_domain": "osint"})
@challenges.route(
    "/steganography", methods=["GET"], defaults={"active_domain": "stego"}
)
@challenges.route(
    "/cryptography", methods=["GET"], defaults={"active_domain": "crypto"}
)
@challenges.route(
    "/digital-forensics", methods=["GET"], defaults={"active_domain": "forensics"}
)
@challenges.route(
    "/networking", methods=["GET"], defaults={"active_domain": "networking"}
)
@challenges.route("/web", methods=["GET"], defaults={"active_domain": "web"})
@challenges.route("/pwn-misc", methods=["GET"], defaults={"active_domain": "pwn_misc"})
@require_complete_profile
@during_ctf_time_only
@require_verified_emails
@check_challenge_visibility
def domain_listing(active_domain):
    return _render_challenges_page(active_domain=active_domain)
