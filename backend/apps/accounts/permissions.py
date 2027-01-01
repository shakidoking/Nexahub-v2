from rest_framework.permissions import BasePermission


class HasActivatedRole(BasePermission):
    """Require the user to have deliberately activated one of the allowed roles."""

    allowed_roles: tuple[str, ...] = ()

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        roles = getattr(view, "required_roles", self.allowed_roles)
        if not roles:
            return True
        return user.role_activations.filter(role__in=roles).exists()


class IsOwnerOrAdmin(BasePermission):
    owner_attr = "owner_id"

    def has_object_permission(self, request, view, obj):
        if request.user.is_staff:
            return True
        attr = getattr(view, "owner_attr", self.owner_attr)
        return getattr(obj, attr, None) == request.user.id
