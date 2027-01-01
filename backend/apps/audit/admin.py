from django.contrib import admin
from .models import AppNotification, AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "action", "actor", "target_type", "target_id")
    search_fields = ("action", "target_id", "target_type")
    readonly_fields = ("id", "actor", "action", "target_type", "target_id", "metadata", "ip_address", "created_at")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


admin.site.register(AppNotification)
