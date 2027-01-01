from django.urls import path
from .views import (
    OfferConfirmAvailabilityView,
    OfferDetailView,
    OfferDraftCreateView,
    OfferListView,
    OfferReportView,
    OfferStarView,
    OfferSubmitView,
    PaidCommunityListView,
    PlaceMatchView,
)

urlpatterns = [
    path("places/match/", PlaceMatchView.as_view(), name="place-match"),
    path("listings/", OfferListView.as_view(), name="offer-list"),
    path("listings/drafts/", OfferDraftCreateView.as_view(), name="offer-draft-create"),
    path("listings/<uuid:pk>/", OfferDetailView.as_view(), name="offer-detail"),
    path("listings/<uuid:pk>/submit/", OfferSubmitView.as_view(), name="offer-submit"),
    path("listings/<uuid:pk>/confirm-availability/", OfferConfirmAvailabilityView.as_view(), name="offer-confirm"),
    path("listings/<uuid:pk>/star/", OfferStarView.as_view(), name="offer-star"),
    path("listings/<uuid:pk>/report/", OfferReportView.as_view(), name="offer-report"),
    path("communities/", PaidCommunityListView.as_view(), name="community-list"),
]
