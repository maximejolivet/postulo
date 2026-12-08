<?php

declare(strict_types=1);

namespace App\Shared\Api;

use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/** Lecture et validation du corps JSON des requêtes (validation côté serveur, CLAUDE.md). */
final class ApiInput
{
    public function __construct(private readonly ValidatorInterface $validator)
    {
    }

    /**
     * @return array<string, mixed>
     */
    public function body(Request $request): array
    {
        if ('' === $request->getContent()) {
            return [];
        }
        try {
            $data = json_decode($request->getContent(), true, 512, \JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new ApiValidationFailed(['body' => 'Le corps de la requête doit être un objet JSON valide.']);
        }
        if (!\is_array($data)) {
            throw new ApiValidationFailed(['body' => 'Le corps de la requête doit être un objet JSON valide.']);
        }
        /** @var array<string, mixed> $data */
        return $data;
    }

    /**
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public function validate(array $data, Constraint $constraint): array
    {
        $violations = $this->validator->validate($data, $constraint);
        if (\count($violations) > 0) {
            $errors = [];
            foreach ($violations as $violation) {
                $field = trim((string) $violation->getPropertyPath(), '[]');
                $errors[$field !== '' ? $field : 'body'] ??= (string) $violation->getMessage();
            }

            throw new ApiValidationFailed($errors);
        }

        return $data;
    }
}
