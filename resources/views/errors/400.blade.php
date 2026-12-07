@include('errors.layout', [
    'code' => '400',
    'title' => app()->getLocale() === 'bn' ? 'অবৈধ অনুরোধ' : 'Bad request',
    'description' => app()->getLocale() === 'bn' ? 'আপনার অনুরোধটি প্রক্রিয়া করা যায়নি।' : 'The request could not be understood by the server.',
])
