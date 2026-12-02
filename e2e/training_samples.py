"""Synthetic training fixtures and signed-record assertions for isolated screen tests."""
from decimal import Decimal
from django.contrib.auth import get_user_model
from endorsement.models import Endorsement, GroundTrainingRecord, CertificateRequirementCompletion
from flights.models import Flight


def run(action):
    user=get_user_model().objects.get(username='screen-test@example.invalid')
    if action=='training-enable':
        user.first_name='Screen';user.last_name='Instructor';user.save(update_fields=['first_name','last_name'])
        profile=user.profile
        profile.cfi_features_enabled=True
        profile.instructor_certificate_number='0000000CFI'
        profile.instructor_kind='flight_instructor'
        profile.instructor_date_type='Exp.'
        from datetime import date
        profile.instructor_end_date=date(2028,12,31)
        profile.save()
        print('Enabled synthetic instructor credentials for disposable training checks.')
    elif action=='training-confirmed':
        assert CertificateRequirementCompletion.objects.filter(user=user).count()==1
        assert not Endorsement.objects.exists()
        print('PASS: one owned requirement confirmation saved.')
    elif action=='training-ground-signed':
        records=Endorsement.objects.filter(user=user,kind='GND')
        assert records.count()==1, 'Waiting for exactly one signed ground lesson.'
        item=records.get()
        assert item.issuing_instructor and item.flight_id is None
        record=GroundTrainingRecord.objects.get(endorsement=item)
        assert record.duration==Decimal('1.5')
        assert item.signed_data['document']['details']['detail_1']=='Weather and navigation'
        assert item.signed_data['signing_audit']['method']=='authenticated_instructor_account'
        assert not item.deliveries.exists()
        assert not Flight.objects.exists()
        assert not CertificateRequirementCompletion.objects.exists()
        print('PASS: one encrypted, signed ground lesson; 1.5 hr given; no flight or duplicate confirmation.')
    else:
        assert action in ('training-ready','training-accessibility')
        if action=='training-accessibility':
            assert not CertificateRequirementCompletion.objects.exists()
        assert not Endorsement.objects.exists() and not Flight.objects.exists()
        print('PASS: training starts empty in disposable database.')
