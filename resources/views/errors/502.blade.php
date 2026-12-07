@include('errors.layout', [
    'code' => '502',
    'title' => app()->getLocale() === 'bn' ? 'সেবা সাময়িকভাবে অনুপলব্ধ' : 'Service temporarily unavailable',
    'description' => app()->getLocale() === 'bn' ? 'গেটওয়ে সাময়িকভাবে অনুপলব্ধ। অনুগ্রহ করে পরে চেষ্টা করুন।' : 'The upstream service is temporarily unavailable. Please try again later.',
])
