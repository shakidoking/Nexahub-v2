from django.contrib import admin
from .models import Product, ServiceListing, ShopOrder

admin.site.register(Product)
admin.site.register(ServiceListing)
admin.site.register(ShopOrder)
