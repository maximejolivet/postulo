<?php

declare(strict_types=1);

namespace App\Company\Controller;

use App\Company\Entity\Company;
use App\Company\Repository\CompanyRepository;
use App\Company\Repository\ContactRepository;
use App\Company\Repository\JobOfferRepository;
use App\Company\Service\CompanyMerger;
use App\Identity\Entity\User;
use App\Recruitment\Repository\ApplicationRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\Scalar;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraints as Assert;

/** Doublons probables d'entreprises (même nom une fois normalisé) et fusion (BR-05 : aucune donnée perdue). */
final class CompanyMergeController extends AbstractController
{
    /** Mots de forme juridique ou de rattachement, ignorés pour comparer deux noms. */
    private const LEGAL_WORDS = ['sas', 'sasu', 'sarl', 'eurl', 'sa', 'ltd', 'llc', 'gmbh', 'inc', 'groupe', 'group'];

    public function __construct(
        private readonly CompanyRepository $companies,
        private readonly ApplicationRepository $applications,
        private readonly ContactRepository $contacts,
        private readonly JobOfferRepository $offers,
        private readonly CompanyMerger $merger,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/companies/duplicates', name: 'api_companies_duplicates', methods: ['GET'])]
    public function duplicates(): JsonResponse
    {
        $user = $this->user();
        $groups = [];
        foreach ($this->companies->findBy(['owner' => $user], ['name' => 'ASC', 'id' => 'ASC']) as $company) {
            $groups[self::key($company->getName())][] = $company;
        }

        $result = [];
        foreach ($groups as $key => $members) {
            if ('' === $key || \count($members) < 2) {
                continue;
            }
            $result[] = [
                'key' => $key,
                'companies' => array_map(fn (Company $c): array => [
                    'id' => $c->getId(),
                    'name' => $c->getName(),
                    'type' => $c->getType()->value,
                    'hasLogo' => $c->hasLogo(),
                    'relations' => $this->relations($c),
                ], $members),
            ];
        }

        return $this->json($result);
    }

    #[Route('/api/companies/merge', name: 'api_companies_merge', methods: ['POST'])]
    public function merge(Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), new Assert\Collection(
            fields: [
                'keepId' => new Assert\Required([new Assert\NotBlank(message: 'Entreprise à conserver obligatoire.'), new Assert\Regex(pattern: '/^\d+$/')]),
                'dropId' => new Assert\Required([new Assert\NotBlank(message: 'Entreprise à fusionner obligatoire.'), new Assert\Regex(pattern: '/^\d+$/')]),
            ],
            allowExtraFields: false,
        ));
        $user = $this->user();
        $keep = $this->companies->findOwned($user, Scalar::string($data['keepId'])) ?? throw new NotFoundHttpException();
        $drop = $this->companies->findOwned($user, Scalar::string($data['dropId'])) ?? throw new NotFoundHttpException();
        $this->merger->merge($keep, $drop);

        return $this->json(['keptId' => $keep->getId()]);
    }

    /**
     * Nom normalisé pour comparer : minuscules, sans accents ni ponctuation, sans mots juridiques.
     */
    public static function key(string $name): string
    {
        $value = mb_strtolower(trim($name));
        $value = \Normalizer::normalize($value, \Normalizer::FORM_D) ?: $value;
        $value = (string) preg_replace('/\p{Mn}/u', '', $value);
        $value = (string) preg_replace('/[^a-z0-9]+/', ' ', $value);
        $words = array_values(array_filter(explode(' ', $value), static fn (string $word): bool => '' !== $word && !\in_array($word, self::LEGAL_WORDS, true)));

        return implode(' ', $words);
    }

    /**
     * @return array{applications: int, contacts: int, offers: int}
     */
    private function relations(Company $company): array
    {
        return [
            'applications' => $this->applications->countForCompany($company),
            'contacts' => $this->contacts->count(['company' => $company]),
            'offers' => $this->offers->count(['company' => $company]),
        ];
    }

    private function user(): User
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $user;
    }
}
