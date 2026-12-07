@include('errors.layout', [
    'code' => '405',
    'title' => app()->getLocale() === 'bn' ? 'পদ্ধতি অনুমোদিত নয়' : 'Method not allowed',
    'description' => app()->getLocale() === 'bn' ? 'এই অনুরোধ পদ্ধতিটি এখানে সমর্থিত নয়।' : 'The requested HTTP method is not supported for this endpoint.',
])
