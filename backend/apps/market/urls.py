from django.urls import path
from .views import (
    ProductListCreateView,
    ServiceListCreateView,
    ShopOrderCreateView,
    ShopOrderDeliverView,
)

urlpatterns = [
    path("products/", ProductListCreateView.as_view(), name="product-list-create"),
    path("services/", ServiceListCreateView.as_view(), name="service-list-create"),
    path("orders/", ShopOrderCreateView.as_view(), name="order-create"),
    path("orders/<uuid:pk>/deliver/", ShopOrderDeliverView.as_view(), name="order-deliver"),
]
