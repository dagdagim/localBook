import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

class AppStrings {
  final String lang;
  const AppStrings(this.lang);

  bool get isAm => lang == 'am';

  String pick(String en, String? am) {
    if (isAm && am != null && am.trim().isNotEmpty) return am;
    return en;
  }

  String get navDiscover => isAm ? 'ዋና ገጽ' : 'Discover';
  String get navExplore => isAm ? 'ያስሱ' : 'Explore';
  String get navAskAi => isAm ? 'AI ይጠይቁ' : 'Ask AI';
  String get navBookings => isAm ? 'ቀጠሮዎች' : 'Bookings';
  String get navAccount => isAm ? 'መለያ' : 'Account';

  String get heroEyebrow =>
      isAm ? 'የተመረጡ የአካባቢ ስፍራዎች' : 'CURATED DISCOVERY & INSTANT BOOKING';
  String get heroTitle =>
      isAm ? 'ለመገኘት የሚያጓጉ ልዩ ስፍራዎችን ያግኙ።' : 'Discover remarkable places worth showing up for.';
  String get heroSubtitle => isAm
      ? 'ከቦሌ እስከ ለንደን ያሉ ምርጥ ምግብ ቤቶችን፣ ስፓዎችን እና የባህል ልምዶችን በቀጥታ ይያዙ።'
      : 'Reserve independent dining rooms, architectural bathhouses, and workshops with verified live availability.';
  String get searchHint =>
      isAm ? 'ምግብ ቤት፣ ስፓ፣ ቡና ወይም አዳራሽ...' : 'Restaurant, spa, coffee workshop...';

  String get categoriesTitle => isAm ? 'ምድቦችን ያስሱ' : 'Explore Categories';
  String get featuredTitle => isAm ? 'ተለይተው የቀረቡ ስፍራዎች' : 'Featured Houses & Venues';
  String get destinationsTitle => isAm ? 'ተወዳጅ መዳረሻዎች' : 'Trending Destinations';
  String get recommendedTitle => isAm ? 'የሚመከሩ ልምዶች' : 'Recommended Experiences';
  String get recentlyViewedTitle => isAm ? 'በቅርቡ የታዩ' : 'Recently Viewed';
  String get fromLabel => isAm ? 'ከ' : 'From';

  String get exploreTitle => isAm ? 'ስፍራዎችን ያስሱ' : 'Explore Venues';
  String get filtersLabel => isAm ? 'ማጣሪያዎች' : 'Filters';
  String get mapView => isAm ? 'ካርታ' : 'Map';
  String get listView => isAm ? 'ዝርዝር' : 'List';
  String get emptyExploreTitle => isAm ? 'ስፍራ አልተገኘም' : 'No venues match your filters';
  String get resetFilters => isAm ? 'ማጣሪያ አጽዳ' : 'Reset filters';

  String get servicesTitle => isAm ? 'አገልግሎቶች እና ዋጋዎች' : 'Services & Experiences';
  String get hoursTitle => isAm ? 'የስራ ሰዓቶች' : 'Opening Hours';
  String get policyTitle => isAm ? 'የመሰረዝ መመሪያ' : 'Cancellation Policy';
  String get reviewsTitle => isAm ? 'የተረጋገጡ ግምገማዎች' : 'Verified Reviews';
  String get reserveBtn => isAm ? 'ቦታ ይያዙ' : 'Reserve';
  String get selectAndBook => isAm ? 'ይምረጡ እና ሰዓት ይያዙ' : 'Select & Pick Time';

  String get chooseDate => isAm ? '1. ቀን ይምረጡ' : '1. Choose Date';
  String get chooseSlot => isAm ? '2. ክፍት ሰዓቶች' : '2. Available Time Slots';
  String get guestsLabel => isAm ? 'እንግዶች' : 'Guests';
  String get notesLabel => isAm ? 'ልዩ ማስታወሻ (አማራጭ)' : 'Special requests (optional)';
  String get continueStripe => isAm ? 'ወደ Stripe ክፍያ ይቀጥሉ' : 'Continue to Stripe Checkout';
  String get confirmFree => isAm ? 'ነጻ ቦታ ማስያዝን ያረጋግጡ' : 'Confirm Free Reservation';

  String get askAiTitle => isAm ? 'LocalBook AI ይጠይቁ' : 'Ask LocalBook';
  String get askAiPlaceholder => isAm
      ? 'ምሳሌ፡ ለቅዳሜ በአዲስ አበባ ከ\$100 በታች የፍቅር እራት ቤት...'
      : 'e.g. Romantic dinner in Addis Ababa under \$100...';

  String get signIn => isAm ? 'ይግቡ' : 'Sign in';
  String get register => isAm ? 'መለያ ፍጠር' : 'Create account';
  String get signOut => isAm ? 'ውጣ' : 'Sign out';
  String get favorites => isAm ? 'የተወደዱ' : 'Saved Venues';
  String get notifications => isAm ? 'ማሳወቂያዎች' : 'Notifications';
  String get ownerPortal => isAm ? 'የንግድ ባለቤት ፖርታል' : 'Business Owner Portal';
  String get adminPortal => isAm ? 'የአስተዳዳሪ ኮንሶል' : 'Admin Console';
}

class LocaleProvider extends ChangeNotifier {
  static const _prefsKey = 'localbook_mobile_lang';
  String _language = 'en';

  String get language => _language;
  AppStrings get strings => AppStrings(_language);

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_prefsKey);
    if (saved == 'am' || saved == 'en') {
      _language = saved!;
      notifyListeners();
    }
  }

  Future<void> setLanguage(String code) async {
    if (code != 'en' && code != 'am') return;
    _language = code;
    notifyListeners();
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefsKey, code);
  }

  Future<void> toggle() => setLanguage(_language == 'en' ? 'am' : 'en');
}
