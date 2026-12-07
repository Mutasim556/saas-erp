@include('errors.layout', [
    'code' => '504',
    'title' => app()->getLocale() === 'bn' ? 'অনুরোধের সময় শেষ' : 'Request timed out',
    'description' => app()->getLocale() === 'bn' ? 'সার্ভারের প্রতিক্রিয়া পেতে বেশি সময় লেগেছে। অনুগ্রহ করে পরে চেষ্টা করুন।' : 'The server took too long to respond. Please try again later.',
])
