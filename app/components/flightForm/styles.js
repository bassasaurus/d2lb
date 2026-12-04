import { FORM_SPACING } from '../../theme/layout.mjs';
import { StyleSheet } from 'react-native';

export const createFlightFormStyles = STYLES => StyleSheet.create({
  calendarBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  calendarSheet: {
    width: "94%",
    maxWidth: 420,
    padding: 12,
    backgroundColor: STYLES.surface,
    borderRadius: 16,
  },
  calendarActions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  container: {
    flexDirection: "column",
    justifyContent: "space-between",
    paddingHorizontal: 14, paddingVertical: 10,
  },

  modalView: {
    margin: 20,
    backgroundColor: STYLES.surface,
    borderRadius: 20,
    padding: 35,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },

  errors: {
    color: STYLES.danger,
  },

  centeredView: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 22,
  },

  roleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 8,
    rowGap: 2,
  },
  checkboxContainer: {
    paddingRight: 8,
  },

  approachesSection: {
    borderWidth: 1,
    borderColor: STYLES.grey,
    borderRadius: 10,
    padding: 10,
    marginTop: FORM_SPACING.section,
    marginBottom: 4,
  },
  legendSection: { marginTop: 12 },
  sectionLegend: {
    position: 'absolute',
    left: 12,
    paddingHorizontal: 6,
    lineHeight: 20,
    backgroundColor: STYLES.white,
  },
  approachRow: { flexDirection: 'row', alignItems: 'center' },
  clearApproachType: {
    marginLeft: 8,
    minHeight: 44,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
  },
});
