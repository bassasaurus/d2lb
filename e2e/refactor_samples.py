"""Synthetic fixtures/assertions for the mobile refactor regression scenario."""
from decimal import Decimal
from django.contrib.auth import get_user_model
from flights.models import Flight
from api.models import MobileSyncReceipt
from endorsement.models import Endorsement, EndorsementInvitation


def run(action):
    user = get_user_model().objects.get(username='screen-test@example.invalid')
    if action == 'refactor-seed':
        from training_samples import run as training
        training('training-enable')
        other = get_user_model().objects.create_user(
            username='second-screen-test@example.invalid', email='second-screen-test@example.invalid',
            password='Disposable-screen-test-42', first_name='Second', last_name='Student')
        other.profile.free_access = True
        other.profile.save()
        print('Seeded second synthetic account for isolation checks.')
        return
    if action == 'refactor-empty':
        assert not Flight.objects.filter(user=user).exists()
        assert not MobileSyncReceipt.objects.filter(user=user).exists()
        print('PASS: unfinished draft did not create a server flight or sync operation.')
        return
    flight = Flight.objects.get(user=user)
    assert flight.route == 'KAUS-KDFW' and flight.duration == Decimal('1.2')
    receipts = MobileSyncReceipt.objects.filter(user=user)
    assert receipts.count() == 1
    assert receipts.get().response['flight']['id'] == flight.pk
    invitations = EndorsementInvitation.objects.filter(flight=flight)
    records = Endorsement.objects.filter(flight=flight, kind='LES')
    if action == 'refactor-flight':
        assert not invitations.exists() and not records.exists()
    elif action == 'refactor-request':
        assert invitations.count() == 1 and invitations.get().account_signing
        assert invitations.get().endorsement_id is None and not records.exists()
    elif action == 'refactor-signed':
        assert invitations.count() == 1 and records.count() == 1
        record = records.get()
        assert invitations.get().endorsement_id == record.pk
        assert record.signed_data['document']['details']['detail_1'] == 'TEST ONLY: slow flight and landings'
        assert record.signed_data['signing_audit']['method'] == 'authenticated_instructor_account'
        from rest_framework.test import APIClient
        client = APIClient(); client.force_authenticate(user)
        statuses = client.get('/api/mobile/flights/lesson-status/', {'ids': str(flight.pk)})
        assert statuses.status_code == 200
        rows = statuses.data.get('flights', statuses.data) if isinstance(statuses.data, dict) else statuses.data
        assert any(row['id'] == flight.pk and row['has_signed_lesson'] for row in rows), statuses.data
    else:
        raise AssertionError(f'Unknown refactor checkpoint: {action}')
    print(f'PASS: {action}; stable flight ID, one sync operation, {invitations.count()} request(s), {records.count()} signed lesson(s).')
