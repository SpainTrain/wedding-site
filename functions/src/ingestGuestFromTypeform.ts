import { z } from 'zod'
import { parseFullName } from 'parse-full-name'

import { logger } from 'firebase-functions'
import type { Request } from 'firebase-functions/v2/https'
import type { Response } from 'express'
import { getFirestore } from 'firebase-admin/firestore'

import { parseTypeformRes } from './parseTypeformRes'
import { inviteesCollName, guestsCollName } from './collections'
import { InviteeRecord, GuestRecordData } from './schemas'

const inviteeToGuest = ({
  id,
  name,
  email,
  mobile,
}: z.infer<typeof InviteeRecord>): z.infer<typeof GuestRecordData> => ({
  email,
  mobile,
  firstName: parseFullName(name).first ?? name,
  lastName: parseFullName(name).last ?? name,
  inviteeId: id,
  eventsAttending: [],
  eventsInvited: [],
  eventsRegretting: [],
  vaxRequirementDisposition: 'Unviewed',
  dinnerChoice: 'Not Yet Selected',
})

export const ingestFromTypeform = async (
  request: Request,
  response: Response
) => {
  logger.info('ingestGuestFromTypeform', { structuredData: true })
  logger.debug(request.body, { structuredData: true })

  const attendeeRecord = parseTypeformRes(request.body)
  logger.info(attendeeRecord, { structuredData: true })

  // Create attendee
  const attendeeDoc = await getFirestore()
    .collection(inviteesCollName)
    .add(attendeeRecord)
  logger.info(`${attendeeRecord.name} written to DB`, {
    structuredData: true,
  })

  // Create guest
  const guestRecord = inviteeToGuest({ id: attendeeDoc.id, ...attendeeRecord })
  await getFirestore().collection(guestsCollName).add(guestRecord)

  response.send(attendeeRecord)
}
