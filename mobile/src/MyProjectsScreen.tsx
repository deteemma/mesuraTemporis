// Onglet « Mes projets » (ADR-0016, ADR-0031) : mêmes données que le web
// (web/src/pages/MyProjectsPage.tsx). Total général, puis une carte par Projet
// avec sa Durée totale et celles de ses Activités, en hh:mm:ss. Le calcul
// (affectation, Chronomètre en cours exclu, ordre) est fait par l'API avec
// `shared/` : l'écran n'affiche que ce qu'elle renvoie. Comme dans l'Historique,
// les noms prennent toute la largeur et la Durée totale est dessous.
import { type MyProjectsDto, formatSeconds } from '@app/shared';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from './api';
import { useI18n } from './i18n';
import { useNotifyError } from './notifications';
import { useReloadOnForeground } from './timer-hooks';
import { colors, ui } from './theme';

export function MyProjectsScreen() {
  const { t } = useI18n();
  const notifyError = useNotifyError();

  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useReloadOnForeground(reload);

  const [summary, setSummary] = useState<MyProjectsDto | null>(null);
  useEffect(() => {
    let active = true;
    api.myProjects().then((loaded) => active && setSummary(loaded), notifyError);
    return () => {
      active = false;
    };
  }, [version, notifyError]);

  return (
    <ScrollView style={ui.scroll} contentContainerStyle={ui.content}>
      <Text style={ui.title} accessibilityRole="header">
        {t('NAV_MES_PROJETS')}
      </Text>

      {/* Rien pendant le chargement, comme le web : en cas d'échec, la notification suffit. */}
      {!summary ? null : summary.projects.length === 0 ? (
        <Text style={ui.muted}>{t('MES_PROJETS_MESSAGE_VIDE')}</Text>
      ) : (
        <>
          <View style={[ui.card, styles.total]}>
            <Text style={styles.totalValue}>{formatSeconds(summary.totalSeconds)}</Text>
            <Text style={ui.muted}>{t('MES_PROJETS_TOTAL_GENERAL')}</Text>
          </View>

          {summary.projects.map((project) => (
            <View key={project.projectId} style={ui.card}>
              <View style={styles.named}>
                <Text style={ui.subtitle} accessibilityRole="header">
                  {project.projectName}
                </Text>
                <Text style={ui.badge}>{formatSeconds(project.totalSeconds)}</Text>
              </View>

              {project.activities.map((activity) => (
                <View key={activity.activityId} style={[styles.named, styles.activity]}>
                  <Text style={styles.activityName}>{activity.activityName}</Text>
                  <Text style={ui.badge}>{formatSeconds(activity.totalSeconds)}</Text>
                </View>
              ))}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  total: { alignItems: 'center', gap: 4 },
  totalValue: { color: colors.text, fontSize: 28, fontWeight: '600', fontVariant: ['tabular-nums'] },
  named: { alignItems: 'flex-start', gap: 6 },
  activity: { paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  activityName: { color: colors.text, fontSize: 15 },
});
