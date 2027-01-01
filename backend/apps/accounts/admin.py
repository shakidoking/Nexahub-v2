from django.contrib import admin
from .models import OtpChallenge, RoleActivation, User, UserSettings

admin.site.register(User)
admin.site.register(RoleActivation)
admin.site.register(UserSettings)
admin.site.register(OtpChallenge)
