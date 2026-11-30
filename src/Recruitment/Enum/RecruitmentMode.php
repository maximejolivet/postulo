<?php

declare(strict_types=1);

namespace App\Recruitment\Enum;

/** Mode de recrutement (BR-12). */
enum RecruitmentMode: string
{
    case SurProfil = 'sur profil';
    case SurMission = 'sur mission';
    case Direct = 'direct';
    case Inconnu = 'inconnu';
}
