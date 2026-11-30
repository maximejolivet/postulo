<?php

declare(strict_types=1);

namespace App\Shared\Controller;

use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\HttpFoundation\Response;

/** Point d'entrée unique de l'interface React : toutes les routes non-API servent la même page. */
final class SpaController extends AbstractController
{
    #[Route('/{path}', name: 'app_spa', requirements: ['path' => '^(?!api/).*'], defaults: ['path' => ''], priority: -100)]
    public function index(): Response
    {
        return $this->render('app/index.html.twig');
    }
}
