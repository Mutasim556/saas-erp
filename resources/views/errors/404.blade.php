@include('errors.layout', [
    'code' => '404',
    'title' => app()->getLocale() === 'bn' ? 'পৃষ্ঠাটি পাওয়া যায়নি' : 'Page not found',
    'description' => app()->getLocale() === 'bn' ? 'আপনি যে পৃষ্ঠাটি খুঁজছেন তা অনুপলব্ধ বা আর নেই।' : "The page you're looking for is unavailable or may no longer exist.",
])
