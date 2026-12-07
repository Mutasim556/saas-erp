@include('errors.layout', [
    'code' => '429',
    'title' => app()->getLocale() === 'bn' ? 'অতিরিক্ত অনুরোধ' : 'Too many requests',
    'description' => app()->getLocale() === 'bn' ? 'পুনরায় চেষ্টা করার আগে অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।' : 'Please wait before trying again.',
])
