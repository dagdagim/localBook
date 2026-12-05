# LocalBook Flutter Mobile & Desktop App

Cross-platform Flutter client (`apps/mobile`) connecting directly to the LocalBook Express + PostgreSQL REST API (`/api/v1`).

## Features
- **Editorial Warm-Neutral UI**: `Newsreader`, `Plus Jakarta Sans`, and `Noto Sans Ethiopic` typography, Sienna Terracotta (`#B84A2F`) accent, Lucide icons, and bundled real venue imagery (`assets/images/venues/`).
- **Discovery & Interactive Map**: Featured spotlight carousel, category index, trending destinations, recommended experiences, recently viewed venues, advanced filter sheet, and `flutter_map` interactive markers.
- **Live Slot Booking & Stripe Checkout**: Date picker, real-time `/bookings/slots` availability checks, guest count & notes, and Stripe Checkout launch via `url_launcher`.
- **Ask LocalBook AI**: Conversational AI screen grounded in backend database listings with clickable venue recommendations.
- **Role-Aware Portals**: Customer bookings, cancellation, verified reviews, favorites, notifications, plus Business Owner portal and Admin moderation console.
- **English & Amharic (`EN · አማ`)**: Instant language switching persisted via `SharedPreferences` and synced to user profile.

## Running Locally
Ensure the LocalBook API (`npm run dev:api`) is running on port `4000`, then run:

```bash
cd apps/mobile
flutter pub get
flutter run                        # Default device (Android emulator uses 10.0.2.2:4000 automatically)
# or override API origin:
flutter run --dart-define=API_URL=http://192.168.1.10:4000
```

## Verification
```bash
flutter analyze
flutter test
```
