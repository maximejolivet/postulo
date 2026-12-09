<?php

declare(strict_types=1);

namespace App\Recruitment\Controller;

use App\Identity\Entity\User;
use App\Recruitment\Entity\MessageTemplate;
use App\Recruitment\Repository\MessageTemplateRepository;
use App\Shared\Api\ApiInput;
use App\Shared\Api\Scalar;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Validator\Constraints as Assert;

/** Modèles de messages : propres à l'utilisateur, copiés par lui, jamais envoyés (UC-24). */
final class MessageTemplateController extends AbstractController
{
    private const MAX_BODY_LENGTH = 5000;

    public function __construct(
        private readonly MessageTemplateRepository $templates,
        private readonly EntityManagerInterface $entityManager,
        private readonly ApiInput $input,
    ) {
    }

    #[Route('/api/message-templates', name: 'api_message_templates_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        return $this->json(array_map(fn (MessageTemplate $t): array => $this->serialize($t), $this->templates->findForOwner($this->user())));
    }

    #[Route('/api/message-templates', name: 'api_message_templates_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data = $this->input->validate($this->input->body($request), $this->constraints());

        $template = new MessageTemplate($this->user(), Scalar::string($data['name']), Scalar::string($data['body']), new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $this->entityManager->persist($template);
        $this->entityManager->flush();

        return $this->json($this->serialize($template), Response::HTTP_CREATED);
    }

    #[Route('/api/message-templates/{id}', name: 'api_message_templates_update', methods: ['PATCH'], requirements: ['id' => '\d+'])]
    public function update(string $id, Request $request): JsonResponse
    {
        $template = $this->templates->findOwned($this->user(), $id) ?? throw new NotFoundHttpException();
        $data = $this->input->validate($this->input->body($request), $this->constraints());

        $template->update(Scalar::string($data['name']), Scalar::string($data['body']), new \DateTimeImmutable('now', new \DateTimeZone('UTC')));
        $this->entityManager->flush();

        return $this->json($this->serialize($template));
    }

    #[Route('/api/message-templates/{id}', name: 'api_message_templates_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(string $id): Response
    {
        $template = $this->templates->findOwned($this->user(), $id) ?? throw new NotFoundHttpException();
        $this->entityManager->remove($template);
        $this->entityManager->flush();

        return new Response(status: Response::HTTP_NO_CONTENT);
    }

    private function constraints(): Assert\Collection
    {
        return new Assert\Collection(
            fields: [
                'name' => new Assert\Required([new Assert\NotBlank(message: 'Le nom du modèle est obligatoire.'), new Assert\Length(max: 100)]),
                'body' => new Assert\Required([new Assert\NotBlank(message: 'Le texte du modèle est obligatoire.'), new Assert\Length(max: self::MAX_BODY_LENGTH)]),
            ],
            allowExtraFields: false,
        );
    }

    private function user(): User
    {
        /**
         * @var User $user
         */
        $user = $this->getUser();

        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    private function serialize(MessageTemplate $template): array
    {
        return ['id' => $template->getId(), 'name' => $template->getName(), 'body' => $template->getBody()];
    }
}
