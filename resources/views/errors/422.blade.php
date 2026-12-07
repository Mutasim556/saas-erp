@include('errors.layout', [
    'code' => '422',
    'title' => app()->getLocale() === 'bn' ? 'অবৈধ তথ্য' : 'Invalid request',
    'description' => app()->getLocale() === 'bn' ? 'প্রদত্ত তথ্য যাচাই করা যায়নি।' : 'The submitted request could not be validated.',
])
