import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, H, Screen, T, bilingual } from '../src/ui';
import { colors } from '../src/theme';
import { useLanguageStore } from '../src/i18n';
import { SiteVisitInstructions } from '../src/SiteVisitRecorder';
import { useAuthStore, hasPermission } from '../src/auth';

/**
 * Standalone Site Visit Guidance Screen
 * Provides quick access and instructions for recording site visits
 */
export default function SiteVisitScreen() {
  const router = useRouter();
  useLanguageStore((s) => s.language);
  const role = useAuthStore((s) => s.role);

  // Check if user can record site visits
  const canRecordVisits = hasPermission(role, 'canRecordSiteVisit');

  if (!canRecordVisits) {
    return (
      <Screen>
        <Card style={{ gap: 12, backgroundColor: '#FDECEA', borderColor: colors.red }}>
          <H style={{ color: colors.red }}>{bilingual('परवानगी नाही', 'Access Denied')}</H>
          <T>
            {bilingual(
              'तुमच्या खात्याला स्थळ पाहणी नोंदवण्याची परवानगी नाही. कृपया प्रशासकाशी संपर्क साधा.',
              'Your account is not configured to record site visits. Please contact your administrator.',
            )}
          </T>
          <Btn label={bilingual('मागे जा', 'Go back')} onPress={() => router.back()} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ gap: 16 }}>
        {/* Welcome Card */}
        <Card style={{ gap: 12, backgroundColor: colors.navy + '15', borderColor: colors.navy }}>
          <H style={{ color: colors.navy }}>{bilingual('स्थळ पाहणी नोंद सुरू करा', 'Start Recording Site Visit')}</H>
          <T>
            {bilingual(
              'हे पान नवीन प्रकरण नोंदवण्यासाठी टप्प्याटप्प्याने मार्गदर्शन देते. सुरू करण्यासाठी खालील "नवीन स्थळ पाहणी नोंदवा" बटण दाबा.',
              'This page provides step-by-step guidance for recording a new case. Press the "Record new site visit" button below to begin.',
            )}
          </T>
        </Card>

        {/* Quick Start Button */}
        <Btn
          label={bilingual('नवीन स्थळ पाहणी नोंदवा', 'Record new site visit')}
          onPress={() => router.push('/new')}
        />

        {/* Instructions */}
        <SiteVisitInstructions />

        {/* What You'll Need */}
        <Card style={{ gap: 12 }}>
          <H>{bilingual('लागणारे साहित्य', "What You'll Need")}</H>
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <T style={{ fontSize: 20 }}>📍</T>
              <View style={{ flex: 1 }}>
                <T bold>{bilingual('GPS स्थान', 'GPS Location')}</T>
                <T muted style={{ fontSize: 12 }}>{bilingual('अचूक स्थळ निर्देशांक आपोआप नोंदवले जातील', 'Site coordinates are automatically recorded')}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <T style={{ fontSize: 20 }}>📱</T>
              <View style={{ flex: 1 }}>
                <T bold>{bilingual('कॅमेरा आणि मायक्रोफोन', 'Camera & Microphone')}</T>
                <T muted style={{ fontSize: 12 }}>{bilingual('छायाचित्र आणि व्हिडिओ पुराव्यासाठी कॅमेरा परवानगी द्या', 'Allow camera access for photos/videos')}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <T style={{ fontSize: 20 }}>📄</T>
              <View style={{ flex: 1 }}>
                <T bold>{bilingual('कागदपत्रे', 'Documents')}</T>
                <T muted style={{ fontSize: 12 }}>{bilingual('मालकाकडील कागदपत्रे घ्या किंवा स्कॅन करा', 'Have owner documents or scan them')}</T>
              </View>
            </View>
          </View>
        </Card>

        {/* Common Issues */}
        <Card style={{ gap: 12 }}>
          <H>{bilingual('नेहमीचे प्रश्न', 'FAQ')}</H>
          <View style={{ gap: 10 }}>
            <View style={{ gap: 4 }}>
              <T bold style={{ fontSize: 13 }}>{bilingual('प्र: GPS स्थान मिळत नाही', 'Q: Cannot get GPS location')}</T>
              <T muted style={{ fontSize: 12 }}>{bilingual('स्थान सेवा सुरू करा आणि मोकळ्या जागेत पुन्हा प्रयत्न करा.', 'Enable location services. Go outside and retry in a moment.')}</T>
            </View>
            <View style={{ gap: 4 }}>
              <T bold style={{ fontSize: 13 }}>{bilingual('प्र: कागदपत्र स्कॅन करताना अडचण', 'Q: Cannot scan documents')}</T>
              <T muted style={{ fontSize: 12 }}>{bilingual('कॅमेरा परवानगी तपासा किंवा PDF अपलोड पर्याय वापरा.', 'Check camera permissions. Use PDF upload option instead.')}</T>
            </View>
            <View style={{ gap: 4 }}>
              <T bold style={{ fontSize: 13 }}>{bilingual('प्र: सर्व 12 कागदपत्रे आवश्यक आहेत का?', 'Q: Are all 12 documents required?')}</T>
              <T muted style={{ fontSize: 12 }}>{bilingual('नाही, उपलब्ध / उपलब्ध नाही / लागू नाही असे नोंदवा. कोणतेही लागू कागदपत्र नसल्यास नोटीस 1 जारी होईल.', "No, mark what's present/absent. Notice 1 issues if documents missing.")}</T>
            </View>
          </View>
        </Card>

        {/* Tips */}
        <Card style={{ gap: 12 }}>
          <H>{bilingual('उत्तम पद्धती', 'Best Practices')}</H>
          <View style={{ gap: 6 }}>
            <T muted>✓ {bilingual('स्पष्ट स्थळ छायाचित्रे: संपूर्ण दृश्य + तपशील', 'Clear site photos: Overview + details')}</T>
            <T muted>✓ {bilingual('सर्व कागदपत्रे दोन्ही बाजूंनी स्कॅन करा', 'Scan all documents both sides')}</T>
            <T muted>✓ {bilingual('GPS अचूकता: शक्य असल्यास 10 मीटरच्या आत', 'GPS accuracy: Within 10m if possible')}</T>
            <T muted>✓ {bilingual('नोटीसमध्ये आवश्यक असलेल्या महत्त्वाच्या टिप्पण्या जोडा', 'Add notes that should appear in notices')}</T>
          </View>
        </Card>

        {/* Support */}
        <Card style={{ gap: 8, backgroundColor: '#F3F5F7' }}>
          <T muted style={{ fontSize: 12, textAlign: 'center' }}>
            {bilingual(
              'अडचण आल्यास कृपया आपल्या पर्यवेक्षकांशी संपर्क साधा.',
              'Contact your supervisor for help if you encounter issues.',
            )}
          </T>
        </Card>
      </View>
    </Screen>
  );
}
