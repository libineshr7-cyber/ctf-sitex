from wtforms import TextAreaField
from wtforms.validators import InputRequired

from CTFplatform.forms import BaseForm
from CTFplatform.forms.fields import SubmitField


class SendEmailForm(BaseForm):
    text = TextAreaField("Message", validators=[InputRequired()])
    submit = SubmitField("Send")
