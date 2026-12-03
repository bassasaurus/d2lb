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
    elif action=='training-ground-pending':
        from endorsement.models import EndorsementInvitation
        rows=EndorsementInvitation.objects.filter(user=user)
        assert rows.count()==1 and rows.get().account_signing
        assert rows.get().consumed_at is None and rows.get().endorsement_id is None
        assert not Endorsement.objects.exists() and not Flight.objects.exists()
        assert not CertificateRequirementCompletion.objects.exists()
        print('PASS: one unsigned request; no server signature or flight credit while offline.')
    elif action in ('training-ground-replacement-pending','training-ground-replaced'):
        from endorsement.models import EndorsementInvitation
        from rest_framework.test import APIClient
        client=APIClient();client.force_authenticate(user)
        original=Endorsement.objects.filter(user=user,kind='GND').order_by('pk').first()
        assert original and original.signed_data['document']['details']['detail_1']=='Weather and navigation'
        assert GroundTrainingRecord.objects.get(endorsement=original).duration==Decimal('1.5')
        assert not Flight.objects.exists() and not CertificateRequirementCompletion.objects.exists()
        if action=='training-ground-replacement-pending':
            assert Endorsement.objects.count()==1
            assert not hasattr(original,'replacement') and not hasattr(original,'invalidation')
            pending=EndorsementInvitation.objects.filter(user=user,consumed_at__isnull=True,revoked_at__isnull=True)
            assert pending.count()==1 and pending.get().account_signing
            assert str(client.get('/api/mobile/ground-training/').data['totals']['given'])=='1.5'
            print('PASS: original signed lesson preserved; replacement awaits a new signature; totals remain 1.5 hr.')
        else:
            assert Endorsement.objects.count()==2, 'Waiting for the signed replacement.'
            replacement=Endorsement.objects.get(supersedes=original)
            assert replacement.signed_data['document']['details']['detail_1']=='Weather and navigation corrected'
            assert GroundTrainingRecord.objects.get(endorsement=replacement).duration==Decimal('2.0')
            assert EndorsementInvitation.objects.filter(user=user).count()==2
            assert EndorsementInvitation.objects.filter(user=user,endorsement__isnull=False).count()==2
            listing=client.get('/api/mobile/ground-training/').data
            assert str(listing['totals']['given'])=='2.0' and str(listing['totals']['received'])=='0'
            detail=client.get(f'/api/mobile/ground-training/{replacement.pk}/').data
            assert [row['id'] for row in detail['previous']]==[original.pk]
            for item in [original,replacement]:
                pdf=client.get(f'/api/mobile/endorsements/{item.pk}/pdf/')
                assert pdf.status_code==200 and pdf['Content-Type']=='application/pdf'
                content=b''.join(pdf.streaming_content) if pdf.streaming else pdf.content
                assert content.startswith(b'%PDF-') and len(content)>1000
            print('PASS: exactly two linked signed lessons; current total 2.0 hr; original retained; both PDFs available; no flight credit.')
    elif action=='training-ground-signed':
        records=Endorsement.objects.filter(user=user,kind='GND')
        assert records.count()==1, 'Waiting for exactly one signed ground lesson.'
        item=records.get()
        from endorsement.models import EndorsementInvitation
        assert EndorsementInvitation.objects.filter(user=user).count()==1
        assert EndorsementInvitation.objects.get(user=user).endorsement_id==item.pk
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
