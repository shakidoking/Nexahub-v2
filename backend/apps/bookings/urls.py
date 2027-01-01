from django.urls import path
from .views import (
    BookingListCreateView,
    BookingPayView,
    BookingQuoteView,
    BookingReleaseView,
    BookingRespondView,
    OfferUnlockView,
    ViewingReviewCreateView,
)

urlpatterns = [
    path("listings/<uuid:pk>/unlock/", OfferUnlockView.as_view(), name="offer-unlock"),
    path("bookings/quote/", BookingQuoteView.as_view(), name="booking-quote"),
    path("bookings/", BookingListCreateView.as_view(), name="booking-list-create"),
    path("bookings/<uuid:pk>/respond/", BookingRespondView.as_view(), name="booking-respond"),
    path("bookings/<uuid:pk>/pay/", BookingPayView.as_view(), name="booking-pay"),
    path("bookings/<uuid:pk>/release/", BookingReleaseView.as_view(), name="booking-release"),
    path("bookings/<uuid:pk>/review/", ViewingReviewCreateView.as_view(), name="booking-review"),
]
