@include('errors.layout', [
    'code' => '503',
    'title' => app()->getLocale() === 'bn' ? 'সাময়িকভাবে অনুপলব্ধ' : 'Temporarily unavailable',
    'description' => app()->getLocale() === 'bn' ? 'সেবাটি সাময়িকভাবে রক্ষণাবেক্ষণের জন্য বন্ধ রয়েছে। অনুগ্রহ করে পরে চেষ্টা করুন।' : 'The service is temporarily unavailable. Please try again later.',
])
