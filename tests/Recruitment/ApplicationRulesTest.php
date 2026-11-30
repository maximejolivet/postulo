<?php

declare(strict_types=1);

namespace App\Tests\Recruitment;

use App\Company\Entity\Company;
use App\Company\Enum\CompanyType;
use App\Identity\Entity\User;
use App\Recruitment\Entity\Application;
use App\Recruitment\Entity\PipelineStage;
use App\Recruitment\Enum\Channel;
use App\Recruitment\Enum\ClosingReason;
use App\Recruitment\Enum\Origin;
use App\Recruitment\Enum\RecruitmentMode;
use App\Recruitment\Enum\StageCategory;
use App\Shared\Api\DomainRuleViolation;
use PHPUnit\Framework\TestCase;

/** Règles métier pures, sans base de données (BR-13, BR-19, BR-08). */
final class ApplicationRulesTest extends TestCase
{
    private User $owner;
    private Company $company;
    private PipelineStage $open;
    private PipelineStage $lost;
    private \DateTimeImmutable $now;

    protected function setUp(): void
    {
        $this->owner = new User('ada@example.test', 'Ada');
        $this->company = new Company($this->owner, 'Acme', CompanyType::Esn);
        $this->open = new PipelineStage($this->owner, 'À contacter', 1, StageCategory::Ouverte);
        $this->lost = new PipelineStage($this->owner, 'Refusé', 2, StageCategory::Perdue);
        $this->now = new \DateTimeImmutable('2026-11-30 10:00:00', new \DateTimeZone('UTC'));
    }

    private function application(): Application
    {
        return new Application($this->owner, $this->company, 'Dev', Origin::Spontanee, Channel::Email, RecruitmentMode::Direct, $this->open, $this->now);
    }

    public function testClosingStageWithoutReasonIsRefused(): void
    {
        $app = $this->application();

        $this->expectException(DomainRuleViolation::class);
        $app->changeStage($this->lost, null, $this->now);
    }

    public function testClosingAndReopeningKeepsClosureCoherent(): void
    {
        $app = $this->application();
        $app->changeStage($this->lost, ClosingReason::RefusEntreprise, $this->now);
        self::assertTrue($app->isClosed());
        self::assertFalse($app->isActive());

        $app->changeStage($this->open, null, $this->now);
        self::assertFalse($app->isClosed());
        self::assertNull($app->getClosingReason());
    }

    public function testEndClientMustDifferFromRecruiter(): void
    {
        $app = $this->application();

        $this->expectException(DomainRuleViolation::class);
        $app->update('Dev', Origin::Spontanee, Channel::Email, RecruitmentMode::Direct, \App\Recruitment\Enum\Priority::Normale, $this->company, null, null, null, [], $this->now);
    }

    public function testSentDateCannotBeInTheFuture(): void
    {
        $app = $this->application();

        $this->expectException(DomainRuleViolation::class);
        $app->update('Dev', Origin::Spontanee, Channel::Email, RecruitmentMode::Direct, \App\Recruitment\Enum\Priority::Normale, null, null, new \DateTimeImmutable('2026-12-05'), null, [], $this->now);
    }

    public function testApplicationWithoutSentDateIsAllowed(): void
    {
        $app = $this->application();
        $app->update('Dev', Origin::Spontanee, Channel::Email, RecruitmentMode::Direct, \App\Recruitment\Enum\Priority::Normale, null, null, null, null, [], $this->now);

        self::assertNull($app->getSentOn());
        self::assertTrue($app->isActive());
    }
}
