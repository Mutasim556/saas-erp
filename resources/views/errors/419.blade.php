@include('errors.layout', [
    'code' => '419',
    'title' => app()->getLocale() === 'bn' ? 'সেশনের মেয়াদ শেষ' : 'Session expired',
    'description' => app()->getLocale() === 'bn' ? 'অনুগ্রহ করে পৃষ্ঠাটি রিফ্রেশ করুন বা পুনরায় সাইন-ইন করুন।' : 'Please refresh the page or sign in again.',
    'primaryHref' => '/login',
    'primaryLabel' => app()->getLocale() === 'bn' ? 'পুনরায় সাইন-ইন করুন' : 'Sign In Again',
])
