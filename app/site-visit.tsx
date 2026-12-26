import React, { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, H, Screen, T, bilingual } from '../src/ui';
import { colors } from '../src/theme';
import { useLanguageStore, t } from '../src/i18n';
import { 
  SiteVisitRecorderGuide, 
  SiteVisitChecklist, 
  SiteVisitInstructions, 
  SiteVisitReview,
  SiteVisitStep 
} from '../src/SiteVisitRecorder';
import { useAuthStore, hasPermission } from '../src/auth';

/**
 * Standalone Site Visit Guidance Screen
 * Provides quick access and instructions for recording site visits
 */
export default function SiteVisitScreen() {
  const router = useRouter();
  const language = useLanguageStore((s) => s.language);
  const role = useAuthStore((s) => s.role);
  const [currentStep, setCurrentStep] = useState<SiteVisitStep>('start');

  // Check if user can record site visits
  const canRecordVisits = hasPermission(role, 'canRecordSiteVisit');

  if (!canRecordVisits) {
    return (
      <Screen>
        <Card style={{ gap: 12, backgroundColor: '#FDECEA', borderColor: colors.red }}>
          <H style={{ color: colors.red }}>{bilingual('अनुमति नाही', 'Access Denied')}</H>
          <T>
            {bilingual(
              'आपला खाते स्थळ पाहणी नोंद करण्यासाठी कॉन्फ़िगर केलेला नाही. कृपया आपल्या प्रशासकाशी संपर्क करा.',
              'Your account is not configured to record site visits. Please contact your administrator.',
            )}
          </T>
          <Btn label={bilingual('परत जा', 'Go back')} onPress={() => router.back()} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
        {/* Welcome Card */}
        <Card style={{ gap: 12, backgroundColor: colors.navy + '15', borderColor: colors.navy }}>
          <H style={{ color: colors.navy }}>{bilingual('स्थळ पाहणी नोंदवणे आरंभ करा', 'Start Recording Site Visit')}</H>
          <T>
            {bilingual(
              'यह पेज नई प्रकरण रिकॉर्ड करने के लिए चरण-दर-चरण निर्देश प्रदान करता है। शुरुआत करने के लिए "नई पाहणी" बटन दबाएं।',
              'This page provides step-by-step guidance for recording a new case. Press the "New site visit" button below to begin.',
            )}
          </T>
        </Card>

        {/* Quick Start Button */}
        <Btn 
          label={bilingual('नई स्थळ पाहणी नोंदवा', 'Record new site visit')} 
          onPress={() => router.push('/new')}
        />

        {/* Instructions */}
        <SiteVisitInstructions />

        {/* What You'll Need */}
        <Card style={{ gap: 12 }}>
          <H>{bilingual('आपको किस चीज की आवश्यकता होगी', 'What You\'ll Need')}</H>
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <T style={{ fontSize: 20 }}>📍</T>
              <View style={{ flex: 1 }}>
                <T bold>{bilingual('GPS स्थान', 'GPS Location')}</T>
                <T muted style={{ fontSize: 12 }}>{bilingual('सटीक स्थळ समन्वय स्वचालित रूप से रिकॉर्ड किए जाएंगे', 'Site coordinates are automatically recorded')}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <T style={{ fontSize: 20 }}>📱</T>
              <View style={{ flex: 1 }}>
                <T bold>{bilingual('कैमरा और माइक्रोफोन', 'Camera & Microphone')}</T>
                <T muted style={{ fontSize: 12 }}>{bilingual('छायाचित्र और वीडिओ साक्ष्य के लिए अनुमति दें', 'Allow camera access for photos/videos')}</T>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <T style={{ fontSize: 20 }}>📄</T>
              <View style={{ flex: 1 }}>
                <T bold>{bilingual('दस्तावेज़', 'Documents')}</T>
                <T muted style={{ fontSize: 12 }}>{bilingual('मालिक से कागदपत्र या फोटो लें', 'Have owner documents or scan them')}</T>
              </View>
            </View>
          </View>
        </Card>

        {/* Common Issues */}
        <Card style={{ gap: 12 }}>
          <H>{bilingual('सामान्य प्रश्न', 'FAQ')}</H>
          <View style={{ gap: 10 }}>
            <View style={{ gap: 4 }}>
              <T bold style={{ fontSize: 13 }}>{bilingual('Q: GPS स्थान प्राप्त नहीं हो सकता', 'Q: Cannot get GPS location')}</T>
              <T muted style={{ fontSize: 12 }}>{bilingual('स्थान सेवाएं सक्षम करें और बाहर जाएं। थोड़ी देर में पुनः प्रयास करें।', 'Enable location services. Go outside and retry in a moment.')}</T>
            </View>
            <View style={{ gap: 4 }}>
              <T bold style={{ fontSize: 13 }}>{bilingual('Q: कागदपत्र स्कैन करने में समस्या', 'Q: Cannot scan documents')}</T>
              <T muted style={{ fontSize: 12 }}>{bilingual('कैमरा परमिशन की जाँच करें। PDF अपलोड विकल्प का उपयोग करें।', 'Check camera permissions. Use PDF upload option instead.')}</T>
            </View>
            <View style={{ gap: 4 }}>
              <T bold style={{ fontSize: 13 }}>{bilingual('Q: सभी 12 कागदपत्र आवश्यक हैं?', 'Q: Are all 12 documents required?')}</T>
              <T muted style={{ fontSize: 12 }}>{bilingual('नहीं, केवल उपस्थित/अनुपस्थित चिन्हित करें। नोटिस 1 जारी किया जाएगा यदि कोई अनुपस्थित है।', 'No, mark what\'s present/absent. Notice 1 issues if documents missing.')}</T>
            </View>
          </View>
        </Card>

        {/* Tips */}
        <Card style={{ gap: 12 }}>
          <H>{bilingual('सर्वोत्तम प्रथाएं', 'Best Practices')}</H>
          <View style={{ gap: 6 }}>
            <T muted>✓ {bilingual('स्पष्ट साइट फोटो: सामान्य दृश्य + विवरण', 'Clear site photos: Overview + details')}</T>
            <T muted>✓ {bilingual('सभी कागदपत्रों को दोनों तरफ से स्कैन करें', 'Scan all documents both sides')}</T>
            <T muted>✓ {bilingual('GPS सटीकता: यदि संभव हो तो 10 मीटर के भीतर', 'GPS accuracy: Within 10m if possible')}</T>
            <T muted>✓ {bilingual('महत्वपूर्ण टिप्पणी जोड़ें जो नोटिस में दिखनी चाहिए', 'Add notes that should appear in notices')}</T>
          </View>
        </Card>

        {/* Support */}
        <Card style={{ gap: 8, backgroundColor: '#F3F5F7' }}>
          <T muted style={{ fontSize: 12, textAlign: 'center' }}>
            {bilingual(
              'यदि समस्याएं हैं तो सहायता के लिए अपने पर्यवेक्षक से संपर्क करें।',
              'Contact your supervisor for help if you encounter issues.',
            )}
          </T>
        </Card>
      </ScrollView>
    </Screen>
  );
}
