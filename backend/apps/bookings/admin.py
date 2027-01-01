from django.contrib import admin
from .models import EscrowBooking, IdempotencyKey, UnlockGrant, WalletLedger

admin.site.register(UnlockGrant)
admin.site.register(EscrowBooking)
admin.site.register(WalletLedger)
admin.site.register(IdempotencyKey)
