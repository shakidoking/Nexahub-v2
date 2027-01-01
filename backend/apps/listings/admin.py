from django.contrib import admin
from .models import ListingReport, ListingStar, Offer, OfferUnit, PaidCommunity, Place, ViewingReview

admin.site.register(Place)
admin.site.register(Offer)
admin.site.register(OfferUnit)
admin.site.register(PaidCommunity)
admin.site.register(ListingStar)
admin.site.register(ListingReport)
admin.site.register(ViewingReview)
