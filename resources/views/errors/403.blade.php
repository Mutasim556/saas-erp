@include('errors.layout', [
    'code' => '403',
    'title' => app()->getLocale() === 'bn' ? 'প্রবেশাধিকার সংরক্ষিত' : 'Access denied',
    'description' => app()->getLocale() === 'bn' ? 'এই রিসোর্সে প্রবেশ করার অনুমতি আপনার নেই।' : 'You do not have permission to access this resource.',
])
