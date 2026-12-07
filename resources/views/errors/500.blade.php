@include('errors.layout', [
    'code' => '500',
    'title' => app()->getLocale() === 'bn' ? 'কিছু ভুল হয়েছে' : 'Something went wrong',
    'description' => app()->getLocale() === 'bn' ? 'একটি অপ্রত্যাশিত ত্রুটি ঘটেছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।' : 'An unexpected error occurred. Please try again later.',
])
