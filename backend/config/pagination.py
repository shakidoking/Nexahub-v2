from rest_framework.pagination import CursorPagination


class ViewOrderingCursorPagination(CursorPagination):
    """Use view.ordering when defined, defaulting to -created_at instead of DRF's -created."""

    ordering = "-created_at"

    def get_ordering(self, request, queryset, view):
        view_ordering = getattr(view, "ordering", None)
        if view_ordering:
            return tuple(view_ordering) if isinstance(view_ordering, (list, tuple)) else (view_ordering,)
        return (self.ordering,)
