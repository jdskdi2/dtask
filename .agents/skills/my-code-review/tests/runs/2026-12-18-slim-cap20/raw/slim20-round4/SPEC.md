# Notifications spec
- A failed send is retried up to 3 attempts total.
- No push notifications during quiet hours 22:00-08:00 local time.
- Unsubscribing stops all channels (email and push).
- A notification is marked sent only after the provider accepts it.
