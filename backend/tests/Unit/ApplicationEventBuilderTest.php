<?php

namespace Tests\Unit;

use App\Services\ApplicationEventBuilder;
use PHPUnit\Framework\TestCase;

class ApplicationEventBuilderTest extends TestCase
{
    public function test_same_status_creates_no_event(): void
    {
        $this->assertNull(ApplicationEventBuilder::forStatusChange('pending', 'pending', 'Job', 'Acme'));
    }

    public function test_student_is_notified_for_shortlisted_interviewing_hired_and_rejected(): void
    {
        foreach (['shortlisted', 'interviewing', 'hired', 'rejected'] as $status) {
            $e = ApplicationEventBuilder::forStatusChange('pending', $status, 'Electrician', 'Acme');

            $this->assertTrue($e['notify_student'], $status);
            $this->assertStringContainsString('Electrician', $e['message']);
            $this->assertStringContainsString('Acme', $e['message']);
        }
    }

    public function test_internal_statuses_do_not_notify_the_student(): void
    {
        foreach (['pending', 'hold_kiv'] as $status) {
            $e = ApplicationEventBuilder::forStatusChange('shortlisted', $status, 'Electrician', 'Acme');

            $this->assertFalse($e['notify_student'], $status);
        }
    }

    public function test_student_messages_never_expose_internal_status_names(): void
    {
        foreach (['shortlisted', 'interviewing', 'hired', 'rejected'] as $status) {
            $e = ApplicationEventBuilder::forStatusChange('hold_kiv', $status, 'Electrician', 'Acme');

            $this->assertStringNotContainsStringIgnoringCase('kiv', $e['title'] . ' ' . $e['message']);
        }
    }

    public function test_interview_update_notifies_the_student(): void
    {
        $e = ApplicationEventBuilder::forInterviewUpdate('Electrician', 'Acme');

        $this->assertTrue($e['notify_student']);
        $this->assertSame('Interview updated', $e['title']);
    }
}
