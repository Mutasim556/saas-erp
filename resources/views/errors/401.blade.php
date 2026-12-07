@include('errors.layout', [
    'code' => '401',
    'title' => app()->getLocale() === 'bn' ? 'সাইন-ইন প্রয়োজন' : 'Authentication required',
    'description' => app()->getLocale() === 'bn' ? 'এই রিসোর্সে প্রবেশ করতে অনুগ্রহ করে সাইন-ইন করুন।' : 'Please sign in to access this resource.',
    'primaryHref' => '/login',
    'primaryLabel' => app()->getLocale() === 'bn' ? 'সাইন-ইন করুন' : 'Sign In',
])
