import csv
import json
from io import BytesIO, StringIO

from CTFplatform.models import (
    Flags,
    Hints,
    Tags,
    TeamFields,
    Teams,
    UserFields,
    Users,
    db,
    get_class_by_tablename,
)
from CTFplatform.plugins.challenges import get_chal_class
from CTFplatform.schemas.challenges import ChallengeSchema
from CTFplatform.schemas.teams import TeamSchema
from CTFplatform.schemas.users import UserSchema
from CTFplatform.utils.config import is_teams_mode, is_users_mode
from CTFplatform.utils.scores import get_standings


def get_dumpable_tables():
    csv_keys = list(CSV_KEYS.keys())
    db_keys = list(db.metadata.tables.keys())
    tables = csv_keys + db_keys
    table_keys = list(zip(tables, tables))
    return table_keys


def dump_csv(name):
    dump_func = CSV_KEYS.get(name)
    if dump_func:
        return dump_func()
    elif get_class_by_tablename(name):
        return dump_database_table(tablename=name)
    else:
        raise KeyError


def dump_scoreboard_csv(admin=False):
    # TODO: Add fields to scoreboard data
    temp = StringIO()
    writer = csv.writer(temp)

    standings = get_standings(admin=admin)

    # Get all user fields in a specific order
    user_fields = UserFields.query.all()
    user_field_ids = [f.id for f in user_fields]
    user_field_names = [f.name for f in user_fields]

    if is_teams_mode():
        team_fields = TeamFields.query.all()
        team_field_ids = [f.id for f in team_fields]
        team_field_names = [f.name for f in team_fields]

        header = (
            [
                "place",
                "team",
                "team id",
                "score",
                "member name",
                "member id",
                "member email",
                "member score",
                "team bracket id",
                "team bracket name",
                "member bracket id",
                "member bracket name",
            ]
            + user_field_names
            + team_field_names
        )
        writer.writerow(header)

        for i, standing in enumerate(standings):
            team = Teams.query.filter_by(id=standing.account_id).first()

            # Build field entries using the order of the field values
            team_field_entries = {f.field_id: f.value for f in team.field_entries}
            team_field_values = [
                team_field_entries.get(f_id, "") for f_id in team_field_ids
            ]
            user_field_values = len(user_field_names) * [""]
            team_row = (
                [
                    i + 1,
                    team.name,
                    team.id,
                    standing.score,
                    "",
                    "",
                    "",
                    "",
                    team.bracket_id,
                    team.bracket.name if team.bracket else "",
                    "",
                    "",
                ]
                + user_field_values
                + team_field_values
            )

            writer.writerow(team_row)

            for member in team.members:
                user_field_entries = {f.field_id: f.value for f in member.field_entries}
                user_field_values = [
                    user_field_entries.get(f_id, "") for f_id in user_field_ids
                ]
                team_field_values = len(team_field_names) * [""]
                user_row = (
                    [
                        "",
                        "",
                        "",
                        "",
                        member.name,
                        member.id,
                        member.email,
                        member.score,
                        "",
                        "",
                        member.bracket_id,
                        member.bracket.name if member.bracket else "",
                    ]
                    + user_field_values
                    + team_field_values
                )
                writer.writerow(user_row)
    elif is_users_mode():
        header = [
            "place",
            "user name",
            "user id",
            "user email",
            "score",
            "user bracket id",
            "user bracket name",
        ] + user_field_names
        writer.writerow(header)

        for i, standing in enumerate(standings):
            user = Users.query.filter_by(id=standing.account_id).first()

            # Build field entries using the order of the field values
            user_field_entries = {f.field_id: f.value for f in user.field_entries}
            user_field_values = [
                user_field_entries.get(f_id, "") for f_id in user_field_ids
            ]
            user_row = [
                i + 1,
                user.name,
                user.id,
                user.email,
                standing.score,
                user.bracket_id,
                user.bracket.name if user.bracket else "",
            ] + user_field_values
            writer.writerow(user_row)

    # In Python 3 send_file requires bytes
    output = BytesIO()
    output.write(temp.getvalue().encode("utf-8"))
    output.seek(0)
    temp.close()

    return output


def dump_users_with_fields_csv():
    temp = StringIO()
    writer = csv.writer(temp)

    user_fields = UserFields.query.all()
    user_field_ids = [f.id for f in user_fields]
    user_field_names = [f.name for f in user_fields]

    header = [column.name for column in Users.__mapper__.columns] + user_field_names
    writer.writerow(header)

    responses = Users.query.all()

    for curr in responses:
        user_field_entries = {f.field_id: f.value for f in curr.field_entries}
        user_field_values = [
            user_field_entries.get(f_id, "") for f_id in user_field_ids
        ]
        user_row = [
            getattr(curr, column.name) for column in Users.__mapper__.columns
        ] + user_field_values
        writer.writerow(user_row)

    temp.seek(0)

    # In Python 3 send_file requires bytes
    output = BytesIO()
    output.write(temp.getvalue().encode("utf-8"))
    output.seek(0)
    temp.close()

    return output


def dump_teams_with_fields_csv():
    temp = StringIO()
    writer = csv.writer(temp)

    team_fields = TeamFields.query.all()
    team_field_ids = [f.id for f in team_fields]
    team_field_names = [f.name for f in team_fields]

    header = [column.name for column in Teams.__mapper__.columns] + team_field_names
    writer.writerow(header)

    responses = Teams.query.all()

    for curr in responses:
        team_field_entries = {f.field_id: f.value for f in curr.field_entries}
        team_field_values = [
            team_field_entries.get(f_id, "") for f_id in team_field_ids
        ]

        team_row = [
            getattr(curr, column.name) for column in Teams.__mapper__.columns
        ] + team_field_values

        writer.writerow(team_row)

    temp.seek(0)

    # In Python 3 send_file requires bytes
    output = BytesIO()
    output.write(temp.getvalue().encode("utf-8"))
    output.seek(0)
    temp.close()

    return output


def dump_teams_with_members_fields_csv():
    temp = StringIO()
    writer = csv.writer(temp)

    team_fields = TeamFields.query.all()
    team_field_ids = [f.id for f in team_fields]
    team_field_names = [f.name for f in team_fields]

    user_fields = UserFields.query.all()
    user_field_ids = [f.id for f in user_fields]
    user_field_names = [f.name for f in user_fields]

    user_header = [
        f"member_{column.name}" for column in Users.__mapper__.columns
    ] + user_field_names

    header = (
        [column.name for column in Teams.__mapper__.columns]
        + team_field_names
        + user_header
    )
    writer.writerow(header)

    responses = Teams.query.all()

    for curr in responses:
        team_field_entries = {f.field_id: f.value for f in curr.field_entries}
        team_field_values = [
            team_field_entries.get(f_id, "") for f_id in team_field_ids
        ]

        team_row = [
            getattr(curr, column.name) for column in Teams.__mapper__.columns
        ] + team_field_values

        writer.writerow(team_row)

        for member in curr.members:
            padding = [""] * len(team_row)

            user_field_entries = {f.field_id: f.value for f in member.field_entries}
            user_field_values = [
                user_field_entries.get(f_id, "") for f_id in user_field_ids
            ]
            user_row = [
                getattr(member, column.name) for column in Users.__mapper__.columns
            ] + user_field_values
            writer.writerow(padding + user_row)

    temp.seek(0)

    # In Python 3 send_file requires bytes
    output = BytesIO()
    output.write(temp.getvalue().encode("utf-8"))
    output.seek(0)
    temp.close()

    return output


def dump_users_teams_csv():
    temp = StringIO()
    writer = csv.writer(temp)

    user_fields = UserFields.query.all()
    user_field_ids = [f.id for f in user_fields]
    user_field_names = [f.name for f in user_fields]

    team_fields = TeamFields.query.all()
    team_field_ids = [f.id for f in team_fields]
    team_field_names = [f.name for f in team_fields]

    header = (
        ["id", "name", "email", "password"]
        + user_field_names
        + ["team_id", "team_name", "team_email", "team_password", "team_captain"]
        + team_field_names
    )
    writer.writerow(header)

    for user in Users.query.all():
        user_field_entries = {f.field_id: f.value for f in user.field_entries}
        user_field_values = [
            user_field_entries.get(f_id, "") for f_id in user_field_ids
        ]
        user_data = [user.id, user.name, user.email, user.password] + user_field_values

        team = user.team
        if team:
            team_field_entries = {f.field_id: f.value for f in team.field_entries}
            team_field_values = [
                team_field_entries.get(f_id, "") for f_id in team_field_ids
            ]
            is_captain = team.captain_id == user.id
            team_data = [
                team.id,
                team.name,
                team.email,
                team.password,
                is_captain,
            ] + team_field_values
        else:
            team_data = ["", "", "", ""] + [""] * len(team_field_names)

        writer.writerow(user_data + team_data)

    temp.seek(0)

    output = BytesIO()
    output.write(temp.getvalue().encode("utf-8"))
    output.seek(0)
    temp.close()

    return output


def load_users_teams_csv(dict_reader):
    from CTFplatform.utils.crypto import (
        reset_bulk_hash_rounds,
        set_bulk_hash_rounds,
    )

    token = set_bulk_hash_rounds(8)
    try:
        return _load_users_teams_csv_inner(dict_reader)
    finally:
        reset_bulk_hash_rounds(token)


def _load_users_teams_csv_inner(dict_reader):
    user_schema = UserSchema()
    team_schema = TeamSchema()
    errors = []

    # Bulk-load existing users & teams once to avoid N+1 SELECT queries per row
    all_users = Users.query.all()
    users_by_email = {u.email: u for u in all_users if u.email}
    users_by_name = {u.name: u for u in all_users if u.name}
    teams_by_name = {t.name: t for t in Teams.query.all() if t.name}

    for i, line in enumerate(dict_reader):
        # Throw away fields that we can't use
        _ = line.pop("id", None)
        _ = line.pop("team_id", None)

        team_name = (line.pop("team_name", None) or line.pop("team", "") or "").strip()
        team_email = (line.pop("team_email", "") or "").strip() or None
        raw_phone = (
            line.pop("phone", None)
            or line.pop("mobile", None)
            or line.pop("leader_phone", None)
            or ""
        ).strip()
        team_password = (line.pop("team_password", "") or "").strip()
        captain_val = (
            (
                line.pop("team_captain", None)
                or line.pop("captain", None)
                or line.pop("head", None)
                or line.pop("leader", "")
                or ""
            )
            .strip()
            .lower()
        )
        team_captain = captain_val in ("true", "1", "yes")

        # If password is omitted on the row but phone is provided, use phone as password
        if not (line.get("password") or "").strip() and raw_phone:
            line["password"] = raw_phone

        # Reuse existing user if already imported previously (avoids duplicate failure)
        user_name = (line.get("name") or "").strip()
        user_email = (line.get("email") or "").strip()
        existing_user = (users_by_email.get(user_email) if user_email else None) or (
            users_by_name.get(user_name) if user_name else None
        )

        if existing_user is not None:
            user = existing_user
            if (line.get("password") or "").strip():
                user.password = line["password"].strip()
        else:
            response = user_schema.load(line)
            if response.errors:
                errors.append((i, response.errors))
                continue

            user = response.data
            db.session.add(user)
            db.session.flush()
            if user.email:
                users_by_email[user.email] = user
            if user.name:
                users_by_name[user.name] = user

        if not team_name:
            continue

        team = teams_by_name.get(team_name)
        if team is None:
            effective_team_pw = (
                team_password or raw_phone or (line.get("password") or "").strip()
            )
            team_data = {
                "name": team_name,
                "password": effective_team_pw,
            }
            if team_email:
                team_data["email"] = team_email
            response = team_schema.load(team_data)
            if response.errors:
                errors.append((i, response.errors))
                continue

            team = response.data
            db.session.add(team)
            db.session.flush()
            teams_by_name[team.name] = team

        user.team_id = team.id
        # Auto-assign first member as team head/captain if no captain is set yet
        if team_captain or team.captain_id is None:
            team.captain_id = user.id
            if team_captain and (team_password or raw_phone):
                team.password = team_password or raw_phone

    # Treat a combined roster as one unit, including changes to existing users.
    if errors:
        db.session.rollback()
        return errors

    db.session.commit()
    return True


def dump_database_table(tablename):
    # TODO: It might make sense to limit dumpable tables. Config could potentially leak sensitive information.
    model = get_class_by_tablename(tablename)

    if model is None:
        raise KeyError("Unknown database table")

    temp = StringIO()
    writer = csv.writer(temp)

    header = model.__mapper__.column_attrs.keys()
    writer.writerow(header)

    responses = model.query.all()

    for curr in responses:
        writer.writerow([getattr(curr, column) for column in header])

    temp.seek(0)

    # In Python 3 send_file requires bytes
    output = BytesIO()
    output.write(temp.getvalue().encode("utf-8"))
    output.seek(0)
    temp.close()

    return output


def load_users_csv(dict_reader):
    if dict_reader.fieldnames and any(
        f in dict_reader.fieldnames for f in ("team_name", "team")
    ):
        return load_users_teams_csv(dict_reader)
    from CTFplatform.utils.crypto import (
        reset_bulk_hash_rounds,
        set_bulk_hash_rounds,
    )

    token = set_bulk_hash_rounds(8)
    try:
        schema = UserSchema()
        errors = []
        for i, line in enumerate(dict_reader):
            response = schema.load(line)
            if response.errors:
                errors.append((i, response.errors))
            else:
                db.session.add(response.data)
        db.session.commit()
        if errors:
            return errors
        return True
    finally:
        reset_bulk_hash_rounds(token)


def load_teams_csv(dict_reader):
    from CTFplatform.utils.crypto import (
        reset_bulk_hash_rounds,
        set_bulk_hash_rounds,
    )

    token = set_bulk_hash_rounds(8)
    try:
        schema = TeamSchema()
        errors = []
        for i, line in enumerate(dict_reader):
            response = schema.load(line)
            if response.errors:
                errors.append((i, response.errors))
            else:
                db.session.add(response.data)
        db.session.commit()
        if errors:
            return errors
        return True
    finally:
        reset_bulk_hash_rounds(token)


def load_challenges_csv(dict_reader):
    schema = ChallengeSchema()
    errors = []

    for i, line in enumerate(dict_reader):
        # Throw away fields that we can't trust if provided
        _ = line.pop("id", None)
        _ = line.pop("requirements", None)

        flags = line.pop("flags", None)
        tags = line.pop("tags", None)
        hints = line.pop("hints", None)
        challenge_type = line.pop("type", "standard")

        # Load in custom type_data
        type_data = json.loads(line.pop("type_data", "{}") or "{}")
        line.update(type_data)

        response = schema.load(line)
        if response.errors:
            errors.append((i + 1, response.errors))
            continue

        ChallengeClass = get_chal_class(challenge_type)
        challenge = ChallengeClass.challenge_model(**line)
        db.session.add(challenge)
        db.session.flush()

        if flags:
            try:
                # Allow for column to contain JSON for more flexible data entry
                json_flags = json.loads(flags)
                if isinstance(json_flags, list) and all(
                    isinstance(f, dict) for f in json_flags
                ):
                    for flag in json_flags:
                        type = flag.get("type", "static")
                        content = flag.get("content", "")
                        data = flag.get("data", None)
                        f = Flags(
                            challenge_id=challenge.id,
                            type=type,
                            content=content,
                            data=data,
                        )
                        db.session.add(f)
                else:
                    raise TypeError("Processing flags as strings instead of JSON")

            except (json.JSONDecodeError, TypeError):
                string_flags = [flag.strip() for flag in flags.split(",")]
                for flag in string_flags:
                    f = Flags(
                        type="static",
                        challenge_id=challenge.id,
                        content=flag,
                    )
                    db.session.add(f)

        if tags:
            tags = [tag.strip() for tag in tags.split(",")]
            for tag in tags:
                t = Tags(
                    challenge_id=challenge.id,
                    value=tag,
                )
                db.session.add(t)

        if hints:
            try:
                # Allow for column to contain JSON for more flexible data entry
                json_hints = json.loads(hints)
                if isinstance(json_hints, list) and all(
                    isinstance(h, dict) for h in json_hints
                ):
                    for hint in json_hints:
                        content = hint.get("content", "")
                        cost = hint.get("cost", 0)
                        h = Hints(
                            challenge_id=challenge.id,
                            content=content,
                            cost=cost,
                        )
                        db.session.add(h)
                else:
                    raise TypeError("Processing hints as strings instead of JSON")
            except (json.JSONDecodeError, TypeError):
                string_hints = [hint.strip() for hint in hints.split(",")]
                for hint in string_hints:
                    h = Hints(
                        challenge_id=challenge.id,
                        content=hint,
                    )
                    db.session.add(h)
    db.session.commit()
    if errors:
        return errors
    return True


CSV_KEYS = {
    "scoreboard": dump_scoreboard_csv,
    "scoreboard-admin": lambda: dump_scoreboard_csv(admin=True),
    "users+fields": dump_users_with_fields_csv,
    "users+teams+fields": dump_users_teams_csv,
    "teams+fields": dump_teams_with_fields_csv,
    "teams+members+fields": dump_teams_with_members_fields_csv,
}
